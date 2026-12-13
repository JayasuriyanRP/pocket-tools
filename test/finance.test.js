import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cagr,
  chitFund,
  emi,
  gst,
  incomeTax,
  inr,
  ppf,
  recurringDeposit,
  sip,
  solveInterest,
} from '../src/finance.ts';

const near = (actual, expected, tolerance = 1) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} vs ${expected}`,
  );

test('EMI matches the standard formula and its schedule clears the loan', () => {
  const result = emi(2500000, 8.5, 240);
  near(result.emi, 21696, 1);
  near(result.yearly.at(-1).balance, 0, 0.01);
  near(emi(120000, 0, 12).emi, 10000, 0.001);
});

test('SIP with and without step-up', () => {
  near(sip(10000, 12, 10).invested, 1200000, 0.01);
  near(sip(10000, 12, 10).value, 2323391, 2);
  assert.ok(sip(10000, 12, 10, 10).value > sip(10000, 12, 10).value);
});

test('interest solver recovers each missing value', () => {
  const maturity = solveInterest({ principal: 100000, rate: 8, years: 5 }, 4);
  near(maturity.value, 148594.74, 0.01);
  near(
    solveInterest({ principal: 100000, maturity: maturity.value, years: 5 }, 4)
      .value,
    8,
    1e-6,
  );
  near(
    solveInterest({ maturity: maturity.value, rate: 8, years: 5 }, 4).value,
    100000,
    0.01,
  );
  near(
    solveInterest({ principal: 100000, maturity: maturity.value, rate: 8 }, 4)
      .value,
    5,
    1e-6,
  );
  assert.throws(() => solveInterest({ principal: 1, rate: 1 }, 1));
  near(cagr(100000, 200000, 10), 7.177, 0.001);
});

test('RD and PPF maturity', () => {
  near(recurringDeposit(1000, 6, 12).invested, 12000, 0);
  assert.ok(recurringDeposit(1000, 6, 12).maturity > 12000);
  near(ppf(150000, 7.1, 15).maturity, 4068209, 5);
  assert.throws(() => ppf(200000, 7.1, 15));
});

test('GST adds and removes tax with a split that sums correctly', () => {
  assert.deepEqual(gst(1000, 18, false), {
    net: 1000,
    tax: 180,
    total: 1180,
    cgst: 90,
    sgst: 90,
  });
  const removed = gst(1180, 18, true);
  assert.equal(removed.net, 1000);
  assert.equal(removed.tax, 180);
  const odd = gst(100.01, 5, false);
  assert.equal(odd.cgst + odd.sgst, odd.tax);
});

test('chit fund: early prize costs more, last month pays face value', () => {
  const plan = chitFund({
    value: 1000000,
    months: 40,
    commissionPercent: 5,
    discountPercent: 20,
  });
  near(plan.subscription, 25000, 0);
  near(plan.auctions[0].dividend, (200000 - 50000) / 40, 0.001);
  const first = plan.outcomes[0];
  const last = plan.outcomes.at(-1);
  assert.equal(last.received, 1000000);
  assert.ok(first.paid > first.received);
  assert.ok(first.annualRate > 0);
  assert.throws(() =>
    chitFund({ value: 1, months: 1, commissionPercent: 5, discountPercent: 5 }),
  );
});

test('income tax: rebate, regimes, and cess', () => {
  assert.equal(incomeTax(1275000, 0, 'regular').newRegime.tax, 0);
  near(incomeTax(1500000, 0, 'regular').newRegime.tax, 97500, 1);
  assert.equal(incomeTax(550000, 0, 'regular').oldRegime.tax, 0);
  near(incomeTax(1500000, 150000, 'regular').oldRegime.tax, 210600, 1);
  assert.ok(incomeTax(300000, 0, 'regular').oldRegime.tax === 0);
});

test('rupee formatting uses Indian digit grouping', () => {
  assert.match(inr(1234567), /12,34,567/);
});
