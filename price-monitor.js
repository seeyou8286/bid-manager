#!/usr/bin/env node

const fetch = require("node-fetch");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const cron = require("node-cron");

const CONFIG_PATH = path.join(__dirname, "config.json");
const PRICES_PATH = path.join(__dirname, "prices.json");
const MAX_HISTORY = 200; // 最多保留200条记录

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

function loadPrices() {
  if (!fs.existsSync(PRICES_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(PRICES_PATH, "utf-8"));
  } catch (e) {
    return [];
  }
}

function savePrices(records) {
  fs.writeFileSync(PRICES_PATH, JSON.stringify(records, null, 2), "utf-8");
}

function getTime() {
  const d = new Date();
  return (
    d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0") + " " +
    String(d.getHours()).padStart(2, "0") + ":" +
    String(d.getMinutes()).padStart(2, "0") + ":" +
    String(d.getSeconds()).padStart(2, "0")
  );
}

async function getDateTime(config) {
  const formdata = new FormData();
  formdata.append("launchIds", config.launchId);

  const result = await fetch(
    "https://e.dianping.com/shopdiy/promotion/cpc/ajax/queryMiniTargets",
    { method: "POST", headers: { Cookie: config.cookie }, body: formdata }
  ).then((r) => r.json());

  if (result.code !== 200) {
    throw new Error("cookie失效或接口异常: " + JSON.stringify(result));
  }

  return encodeURIComponent(
    JSON.stringify(result.msg[config.launchId][0].dateTime)
      .replace("[", "")
      .replace("]", "")
  );
}

async function fetchPrices() {
  const config = loadConfig();
  const timestamp = getTime();
  console.log(`[${timestamp}] 开始抓取竞价数据...`);

  try {
    const dateTime = await getDateTime(config);

    const url =
      `https://e.dianping.com/shopdiy/promotion/cpc/ajax/checkTagException` +
      `?shopId=${config.shopId}&launchId=${config.launchId}` +
      `&promoType=9&hourList=&dateTime=${dateTime}&timeDivision=&cityIds=7`;

    const data = await fetch(url, {
      method: "GET",
      headers: { Cookie: config.cookie },
    }).then((r) => r.json());

    if (!data.msg || !data.msg.tagList) {
      throw new Error("返回数据格式异常");
    }

    const dzTag = data.msg.tagList[0];
    const mtTag = data.msg.tagList[1];

    const record = {
      time: timestamp,
      ts: Date.now(),
      dazhong: {
        rank1: dzTag.suggestPriceList[0]?.value || "-",
        rank2: dzTag.suggestPriceList[1]?.value || "-",
        rank3: dzTag.suggestPriceList[2]?.value || "-",
      },
      meituan: {
        rank1: mtTag.suggestPriceList[0]?.value || "-",
        rank2: mtTag.suggestPriceList[1]?.value || "-",
        rank3: mtTag.suggestPriceList[2]?.value || "-",
      },
    };

    const records = loadPrices();
    records.unshift(record);
    if (records.length > MAX_HISTORY) records.splice(MAX_HISTORY);
    savePrices(records);

    console.log(
      `[${timestamp}] 抓取成功 - 大众前三: ${record.dazhong.rank1}/${record.dazhong.rank2}/${record.dazhong.rank3}` +
      ` | 美团前三: ${record.meituan.rank1}/${record.meituan.rank2}/${record.meituan.rank3}`
    );
  } catch (e) {
    console.error(`[${timestamp}] 抓取失败: ${e.message}`);
    // 记录一条失败记录
    const records = loadPrices();
    records.unshift({ time: timestamp, ts: Date.now(), error: e.message });
    if (records.length > MAX_HISTORY) records.splice(MAX_HISTORY);
    savePrices(records);
  }
}

function isOnceMode(argv) {
  return Array.isArray(argv) && argv.includes("--once");
}

function startMonitor(options = {}) {
  const argv = options.argv || process.argv;
  const scheduleFn = options.scheduleFn || cron.schedule;
  const fetchFn = options.fetchFn || fetchPrices;

  if (isOnceMode(argv)) {
    console.log("价格监控单次抓取模式已启动");
    return fetchFn();
  }

  // 每15分钟抓取一次
  scheduleFn("*/15 * * * *", fetchFn);

  // 启动时立即抓取一次
  fetchFn();

  console.log("价格监控已启动，每15分钟抓取一次竞价数据");
  return null;
}

if (require.main === module) {
  startMonitor();
}

module.exports = {
  isOnceMode,
  startMonitor,
};
