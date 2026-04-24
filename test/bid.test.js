const test = require("node:test");
const assert = require("node:assert/strict");

const { resolveRange, computeBidPrices } = require("../bid");

test("resolveRange returns sunday schedule at matched hour", () => {
  const schedule = {
    sunday: { h14: 2.5 },
    weekday: { h14: 1.5 },
  };
  assert.equal(resolveRange(schedule, 0, 14), 2.5);
});

test("resolveRange returns weekday schedule at matched hour", () => {
  const schedule = {
    sunday: { h14: 2.5 },
    weekday: { h21: 3.2 },
  };
  assert.equal(resolveRange(schedule, 2, 21), 3.2);
});

test("resolveRange returns zero when hour not configured", () => {
  const schedule = {
    sunday: { h14: 2.5 },
    weekday: { h21: 3.2 },
  };
  assert.equal(resolveRange(schedule, 2, 11), 0);
});

test("computeBidPrices (hour >= 14) sets dazhong to lowest and clamps meituan", () => {
  const prices = { meituan3: "4.10", dazhong3: "5.20" };
  const config = {
    lowestPrice: "3.00",
    mtBidThreshold: 4,
    mtFixPrice: "3.66",
    dzBidThreshold: 5,
    dzFixPrice: "4.88",
  };

  const result = computeBidPrices(prices, config, 16);
  assert.deepEqual(result, { meituanPrice: "3.66", dazhongPrice: "3.00" });
});

test("computeBidPrices (hour < 14) sets meituan to lowest and clamps dazhong", () => {
  const prices = { meituan3: "4.10", dazhong3: "5.20" };
  const config = {
    lowestPrice: "3.00",
    mtBidThreshold: 4,
    mtFixPrice: "3.66",
    dzBidThreshold: 5,
    dzFixPrice: "4.88",
  };

  const result = computeBidPrices(prices, config, 10);
  assert.deepEqual(result, { meituanPrice: "3.00", dazhongPrice: "4.88" });
});

test("computeBidPrices throws when upstream price payload is invalid", () => {
  const config = {
    lowestPrice: "3.00",
    mtBidThreshold: 4,
    mtFixPrice: "3.66",
    dzBidThreshold: 5,
    dzFixPrice: "4.88",
  };

  assert.throws(
    () => computeBidPrices({ meituan3: "-", dazhong3: "5.20" }, config, 10),
    /invalid price data/
  );
});
