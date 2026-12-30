const { test } = require("node:test");
const assert = require("node:assert/strict");
const { markupKobo, transactionTotalKobo, monthlySchedule } = require("../dist/payments/pricing");

test("transaction markup applies once after the fencing allowance", () => {
  const actual = 10000000n;
  const fencingCost = actual + markupKobo(actual, 30n);
  assert.equal(fencingCost, 13000000n);
  assert.equal(transactionTotalKobo(fencingCost), 15340000n);
  assert.equal(transactionTotalKobo(10000000n), 11800000n);
});
test("twelve monthly installments preserve every kobo and clamp month ends", () => {
  const schedule = monthlySchedule(15340001n, 12, new Date("2027-01-31T12:00:00Z"));
  assert.equal(schedule.length, 12);
  assert.equal(schedule.reduce((sum, i) => sum + i.amountKobo, 0n), 15340001n);
  assert.equal(schedule[1].dueAt.toISOString().slice(0, 10), "2027-02-28");
  assert.equal(schedule[2].dueAt.toISOString().slice(0, 10), "2027-03-31");
  assert.throws(() => monthlySchedule(1n, 12, new Date()), RangeError);
});
