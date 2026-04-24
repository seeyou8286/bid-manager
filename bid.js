#!/usr/bin/env node

const fetch = require("node-fetch");
const cron = require("node-cron");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(__dirname, "config.json");

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

let cronJob = null;

function resolveRange(schedule, day, hour) {
  const sch = schedule || {};
  if (day === 0) {
    if (hour === 14) return sch.sunday?.h14 || 0;
    if (hour === 16) return sch.sunday?.h16 || 0;
    if (hour === 17) return sch.sunday?.h17 || 0;
    if (hour === 19) return sch.sunday?.h19 || 0;
    if (hour === 20) return sch.sunday?.h20 || 0;
    return 0;
  }

  if (hour === 14) return sch.weekday?.h14 || 0;
  if (hour === 17) return sch.weekday?.h17 || 0;
  if (hour === 19) return sch.weekday?.h19 || 0;
  if (hour === 20) return sch.weekday?.h20 || 0;
  if (hour === 21) return sch.weekday?.h21 || 0;
  return 0;
}

function computeBidPrices(price, config, hour) {
  if (!price || Number.isNaN(parseFloat(price.meituan3)) || Number.isNaN(parseFloat(price.dazhong3))) {
    throw new Error("invalid price data");
  }

  let meituanPrice = "" + (parseFloat(price.meituan3) + 0.11);
  let dazhongPrice = "" + (parseFloat(price.dazhong3) + 0.11);

  if (hour >= 14) {
    dazhongPrice = config.lowestPrice;
    if (Number(meituanPrice) >= Number(config.mtBidThreshold || 4)) {
      meituanPrice = config.mtFixPrice;
    }
  } else {
    meituanPrice = config.lowestPrice;
    if (Number(dazhongPrice) > Number(config.dzBidThreshold || 5)) {
      dazhongPrice = config.dzFixPrice;
    }
  }

  return { meituanPrice, dazhongPrice };
}

function startCron() {
  const config = loadConfig();
  if (cronJob) {
    cronJob.stop();
  }
  cronJob = cron.schedule(config.cronSchedule, () => {
    startBid();
  });
  console.log("Cron started:", config.cronSchedule);
}

async function startBid() {
  const config = loadConfig();
  let ts = Date.now();
  let date_ob = new Date(ts);
  let hours = date_ob.getHours();
  let range;
  let day = date_ob.getDay();
  let month = date_ob.getMonth();
  console.log("Month:" + month + ", date:" + date_ob + ", day is " + day);

  range = resolveRange(config.schedule, day, hours);

  let budget = range * 100;

  if (budget != 0) {
    getAllPrice(config)
      .then((price) => {
        bidPrice(price, config);
        console.log("Updated price:" + JSON.stringify(price));
      })
      .then(() => {
        changeBudget(budget, config);
        console.log("Updated budget:" + JSON.stringify(budget));
      });
  }
}

async function getDateTime(config) {
  var formdata = new FormData();
  formdata.append("launchIds", config.launchId);

  var requestOptions = {
    method: "POST",
    headers: { Cookie: config.cookie },
    body: formdata,
  };

  const dateTime = await fetch(
    "https://e.dianping.com/shopdiy/promotion/cpc/ajax/queryMiniTargets",
    requestOptions
  )
    .then((response) => response.json())
    .then((result) => {
      if (result.code != 200) {
        let responseTitle = "桃园-cookie失效";
        var raw = JSON.stringify({
          token: config.pushToken,
          title: responseTitle,
          content: "{'时间':'" + getTime() + "'}",
          topic: "nanshan",
          template: "json",
        });
        sendToAll(raw);
        console.log(raw);
        return null;
      } else {
        let datetime = encodeURIComponent(
          JSON.stringify(result.msg[config.launchId][0].dateTime)
            .replace("[", "")
            .replace("]", "")
        );
        return datetime;
      }
    })
    .catch((error) => {
      console.log("error", error);
    });

  return dateTime;
}

async function changeBudget(budget, config) {
  var formdata = new FormData();
  formdata.append("campaignId", config.campaignId);
  formdata.append("budgetBasic", budget);
  formdata.append("deliverySpeed", "1");
  formdata.append("budgetFloatRatio", "10");
  formdata.append("budgetFloatRule", "5,6,7,12,13,14,17,18,19,23,24,25,29");

  let minutes = new Date(Date.now()).getMinutes();

  var requestOptions = {
    method: "POST",
    headers: { Cookie: config.cookie },
    body: formdata,
  };

  if (minutes <= 9) {
    await fetch(
      "https://e.dianping.com/shopdiy/promotion/cpc/ajax/w/modifyBudget",
      requestOptions
    )
      .then((response) => response.json())
      .then((result) => {
        let responseTitle = "桃园-预算已修改";
        if (result.code != 200) {
          responseTitle = "桃园-预算修改失败";
        }
        var raw = JSON.stringify({
          token: config.pushToken,
          title: responseTitle,
          content:
            "{'时间':'" +
            getTime() +
            "','预算':'" +
            budget +
            "','原因':'" +
            result.msg.msg +
            "'}",
          topic: "nanshan",
          template: "json",
        });
        sendToAll(raw);
        console.log(raw);
        console.log(
          getTime() +
            "   " +
            "\x1b[33m" +
            "修改预算结果:" +
            JSON.stringify(result) +
            "\x1b[0m"
        );
      })
      .catch((error) => console.log("error", error));
  }
}

async function bidPrice(price, config) {
  let formdata = new FormData();
  let hours = new Date(Date.now()).getHours();
  const { meituanPrice, dazhongPrice } = computeBidPrices(price, config, hours);

  formdata.append("launchId", config.launchId);
  formdata.append("targetId", config.targetId);
  formdata.append("price", dazhongPrice);
  formdata.append("mtTargetId", config.mtTargetId);
  formdata.append("mtPrice", meituanPrice);
  formdata.append("eCpcChecked", "true");
  formdata.append("eCpcFloatRatio", "30");

  await fetch(
    "https://e.dianping.com/shopdiy/promotion/cpc/ajax/w/updateLaunchTargetPrice",
    {
      method: "POST",
      headers: { Cookie: config.cookie },
      body: formdata,
    }
  )
    .then((response) => response.json())
    .then((data) => {
      let responseTitle = "桃园-出价成功";
      if (data.code != 200) {
        responseTitle = "桃园-大众点评出价失败";
      }
      var raw = JSON.stringify({
        token: config.pushToken,
        title: responseTitle,
        content:
          "{'时间':'" +
          getTime() +
          "','美团':'" +
          meituanPrice +
          "','大众':'" +
          dazhongPrice +
          "'}",
        topic: "nanshan",
        template: "json",
      });
      sendToAll(raw);
      console.log(raw);
      console.log(
        getTime() +
          "   \x1b[33m修改出价结果:" +
          JSON.stringify(data) +
          "\x1b[0m"
      );
    })
    .catch((err) => {
      console.log(err);
    });
}

async function getAllPrice(config) {
  let dateTime = await getDateTime(config);
  if (dateTime == null) {
    throw new Error("cookie failed");
  }

  const querypriceurl =
    "https://e.dianping.com/shopdiy/promotion/cpc/ajax/checkTagException?shopId=" +
    config.shopId +
    "&launchId=" +
    config.launchId +
    "&promoType=9&hourList=&dateTime=$datetime$&timeDivision=&cityIds=7";

  let url = querypriceurl.replace("$datetime$", dateTime);

  const price = await fetch(url, {
    method: "get",
    headers: { Cookie: config.cookie },
  })
    .then((response) => response.json())
    .then((data) => {
      let dazhongPrice1 = data.msg.tagList[0].suggestPriceList[0].value;
      let dazhongPrice2 = data.msg.tagList[0].suggestPriceList[1].value;
      let dazhongPrice3 = data.msg.tagList[0].suggestPriceList[2].value;
      let meituanPrice1 = data.msg.tagList[1].suggestPriceList[0].value;
      let meituanPrice2 = data.msg.tagList[1].suggestPriceList[1].value;
      let meituanPrice3 = data.msg.tagList[1].suggestPriceList[2].value;
      return {
        meituan: meituanPrice1,
        dazhong: dazhongPrice1,
        meituan2: meituanPrice2,
        dazhong2: dazhongPrice2,
        meituan3: meituanPrice3,
        dazhong3: dazhongPrice3,
      };
    })
    .catch((err) => {
      console.log(err);
      return 0;
    });
  return price;
}

async function sendToAll(raw) {
  var requestOptions = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw,
    redirect: "follow",
  };
  await fetch("http://www.pushplus.plus/send", requestOptions)
    .then((response) => response.text())
    .then((result) => console.log(result))
    .catch((error) => console.log("error", error));
}

function getTime() {
  let date_ob = new Date(Date.now());
  return (
    date_ob.getFullYear() +
    "-" +
    (date_ob.getMonth() + 1) +
    "-" +
    date_ob.getDate() +
    " " +
    date_ob.getHours() +
    "-" +
    date_ob.getMinutes() +
    "-" +
    date_ob.getSeconds()
  );
}

if (require.main === module) {
  startCron();

  // 监听配置文件变化，自动重载
  fs.watch(CONFIG_PATH, () => {
    console.log("config.json changed, reloading cron...");
    setTimeout(() => startCron(), 200);
  });
}

module.exports = {
  resolveRange,
  computeBidPrices,
};
