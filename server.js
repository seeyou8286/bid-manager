const express = require("express");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const app = express();
const PORT = 3002;
const CONFIG_PATH = path.join(__dirname, "config.json");

// 简单密码保护，修改为你自己的密码
const ADMIN_PASSWORD = "admin";

const PRICES_PATH = path.join(__dirname, "prices.json");

app.use(express.json());
app.use("/manager", express.static(path.join(__dirname, "web/dist")));

// 鉴权中间件
function auth(req, res, next) {
  const token = req.headers["x-admin-token"];
  if (token !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "未授权" });
  }
  next();
}

// 登录接口
app.post("/api/login", (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ success: true, token: ADMIN_PASSWORD });
  } else {
    res.status(401).json({ error: "密码错误" });
  }
});

// 读取配置
app.get("/api/config", auth, (req, res) => {
  try {
    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    res.json({ success: true, data: config });
  } catch (e) {
    res.status(500).json({ error: "读取配置失败: " + e.message });
  }
});

// 保存配置
app.post("/api/config", auth, (req, res) => {
  try {
    const newConfig = req.body;
    // 备份旧配置
    const backup = CONFIG_PATH + ".bak";
    if (fs.existsSync(CONFIG_PATH)) {
      fs.copyFileSync(CONFIG_PATH, backup);
    }
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 2), "utf-8");
    res.json({ success: true, message: "配置已保存" });
  } catch (e) {
    res.status(500).json({ error: "保存配置失败: " + e.message });
  }
});

// PM2 控制
app.post("/api/pm2/:action", auth, (req, res) => {
  const { action } = req.params;
  const allowed = ["start", "stop", "restart", "reload"];
  if (!allowed.includes(action)) {
    return res.status(400).json({ error: "不支持的操作" });
  }

  let cmd;
  if (action === "start") {
    cmd = `pm2 start ${path.join(__dirname, "bid.js")} --name bid`;
  } else {
    cmd = `pm2 ${action} bid`;
  }

  exec(cmd, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({ error: stderr || error.message });
    }
    res.json({ success: true, message: stdout || `pm2 ${action} 成功` });
  });
});

// 查询PM2状态
app.get("/api/pm2/status", auth, (req, res) => {
  exec("pm2 jlist", (error, stdout) => {
    if (error) {
      return res.status(500).json({ error: "获取PM2状态失败" });
    }
    try {
      const statusMap = {
        online: "运行中",
        stopped: "已停止",
        stopping: "停止中",
        launching: "启动中",
        errored: "异常",
        "one-launch-status": "启动中",
      };
      const list = JSON.parse(stdout);
      const bid = list.find((p) => p.name === "bid");
      if (!bid) {
        return res.json({ status: "已停止", statusRaw: "stopped", pid: null, uptime: null, restarts: 0 });
      }
      const statusRaw = bid.pm2_env.status;
      res.json({
        status: statusMap[statusRaw] || statusRaw,
        statusRaw,
        pid: bid.pid,
        uptime: bid.pm2_env.pm_uptime,
        restarts: bid.pm2_env.restart_time,
        cpu: bid.monit ? bid.monit.cpu : 0,
        memory: bid.monit ? Math.round(bid.monit.memory / 1024 / 1024) : 0,
      });
    } catch (e) {
      res.status(500).json({ error: "解析PM2状态失败" });
    }
  });
});

// 获取PM2日志（最近50行）
app.get("/api/pm2/logs", auth, (req, res) => {
  exec("pm2 logs bid --lines 50 --nostream", (error, stdout, stderr) => {
    const output = stdout + stderr;
    res.json({ success: true, logs: output });
  });
});

// 获取价格历史记录
app.get("/api/prices", auth, (req, res) => {
  try {
    if (!fs.existsSync(PRICES_PATH)) {
      return res.json({ success: true, data: [] });
    }
    const data = JSON.parse(fs.readFileSync(PRICES_PATH, "utf-8"));
    const limit = parseInt(req.query.limit) || 50;
    res.json({ success: true, data: data.slice(0, limit) });
  } catch (e) {
    res.status(500).json({ error: "读取价格数据失败: " + e.message });
  }
});

// 立即触发一次抓取
app.post("/api/prices/fetch", auth, (req, res) => {
  exec(`node ${path.join(__dirname, "price-monitor.js")} --once`, (error) => {
    if (error) return res.status(500).json({ error: "触发失败" });
  });
  res.json({ success: true, message: "已触发单次抓取，建议15秒后刷新查看结果" });
});

// 访问根路径重定向到 /manager
app.get("/", (req, res) => {
  res.redirect("/manager");
});

// /manager 下所有路由返回前端页面
app.get("/manager/prices", (req, res) => {
  res.sendFile(path.join(__dirname, "web/dist/prices.html"));
});

app.get("/manager*", (req, res) => {
  res.sendFile(path.join(__dirname, "web/dist/index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
