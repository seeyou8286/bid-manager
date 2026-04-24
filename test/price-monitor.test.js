const test = require("node:test");
const assert = require("node:assert/strict");

const { isOnceMode, startMonitor } = require("../price-monitor");

test("isOnceMode returns true when --once exists", () => {
  assert.equal(isOnceMode(["node", "price-monitor.js", "--once"]), true);
});

test("isOnceMode returns false when --once absent", () => {
  assert.equal(isOnceMode(["node", "price-monitor.js"]), false);
});

test("startMonitor in once mode only fetches once", async () => {
  let scheduleCalls = 0;
  let fetchCalls = 0;

  await startMonitor({
    argv: ["node", "price-monitor.js", "--once"],
    scheduleFn: () => {
      scheduleCalls += 1;
    },
    fetchFn: async () => {
      fetchCalls += 1;
    },
  });

  assert.equal(scheduleCalls, 0);
  assert.equal(fetchCalls, 1);
});

test("startMonitor in daemon mode schedules and fetches immediately", () => {
  let scheduleCalls = 0;
  let fetchCalls = 0;

  startMonitor({
    argv: ["node", "price-monitor.js"],
    scheduleFn: () => {
      scheduleCalls += 1;
    },
    fetchFn: () => {
      fetchCalls += 1;
    },
  });

  assert.equal(scheduleCalls, 1);
  assert.equal(fetchCalls, 1);
});
