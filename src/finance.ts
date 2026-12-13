export interface Slab {
  upTo: number;
  rate: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function inr(value: number, fractionDigits = 0) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Number.isFinite(value) ? value : 0);
}

export function inrWords(value: number) {
  const abs = Math.abs(value);
  if (!Number.isFinite(abs) || abs < 1e5) return '';
  const [unit, size] = abs >= 1e7 ? ['crore', 1e7] : ['lakh', 1e5];
  const scaled = abs / size;
  return `${value < 0 ? '-' : ''}${Number(scaled.toFixed(2))} ${unit}`;
}

export function emi(principal: number, annualRate: number, months: number) {
  if (!(principal > 0) || !(months > 0) || annualRate < 0)
    throw new Error('Enter a positive amount and tenure.');
  const r = annualRate / 1200;
  const payment = r
    ? (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1)
    : principal / months;
  const yearly: {
    year: number;
    principal: number;
    interest: number;
    balance: number;
  }[] = [];
  let balance = principal;
  let yearPrincipal = 0;
  let yearInterest = 0;
  for (let month = 1; month <= months; month++) {
    const interest = balance * r;
    const paid = Math.min(payment - interest, balance);
    balance -= paid;
    yearPrincipal += paid;
    yearInterest += interest;
    if (month % 12 === 0 || month === months) {
      yearly.push({
        year: Math.ceil(month / 12),
        principal: yearPrincipal,
        interest: yearInterest,
        balance: Math.max(0, balance),
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }
  const total = payment * months;
  return { emi: payment, total, interest: total - principal, yearly };
}

// Deposits are made at the start of each month; the monthly rate is annual / 12.
export function sip(
  monthly: number,
  annualRate: number,
  years: number,
  stepUpPercent = 0,
) {
  if (!(monthly > 0) || !(years > 0) || annualRate < 0 || stepUpPercent < 0)
    throw new Error('Enter a positive investment and period.');
  const r = annualRate / 1200;
  const months = Math.round(years * 12);
  let value = 0;
  let invested = 0;
  let deposit = monthly;
  for (let month = 1; month <= months; month++) {
    if (month > 1 && (month - 1) % 12 === 0) deposit *= 1 + stepUpPercent / 100;
    value = (value + deposit) * (1 + r);
    invested += deposit;
  }
  return { invested, value, gain: value - invested };
}

export function compoundMaturity(
  principal: number,
  annualRate: number,
  years: number,
  perYear: number,
) {
  return principal * (1 + annualRate / 100 / perYear) ** (perYear * years);
}

export interface InterestInput {
  principal?: number;
  maturity?: number;
  rate?: number;
  years?: number;
}

// Solves for the one missing value among principal, maturity, rate and years.
export function solveInterest(input: InterestInput, perYear: number) {
  const { principal: p, maturity: a, rate, years: t } = input;
  const missing = (['principal', 'maturity', 'rate', 'years'] as const).filter(
    (key) => input[key] === undefined,
  );
  if (missing.length !== 1)
    throw new Error('Leave exactly one field empty to solve for it.');
  const target = missing[0];
  const growth = (r: number, years: number) =>
    (1 + r / 100 / perYear) ** (perYear * years);
  if (target === 'maturity') {
    if (!(p! > 0) || rate! < 0 || !(t! > 0)) throw new Error('Check inputs.');
    return { target, value: p! * growth(rate!, t!) };
  }
  if (target === 'principal') {
    if (!(a! > 0) || rate! < 0 || !(t! > 0)) throw new Error('Check inputs.');
    return { target, value: a! / growth(rate!, t!) };
  }
  if (!(p! > 0) || !(a! > 0)) throw new Error('Check inputs.');
  if (target === 'rate') {
    if (!(t! > 0)) throw new Error('Check inputs.');
    return {
      target,
      value: perYear * ((a! / p!) ** (1 / (perYear * t!)) - 1) * 100,
    };
  }
  if (rate! <= 0 || a! <= p!)
    throw new Error(
      'Maturity must exceed principal and the rate must be positive.',
    );
  return {
    target,
    value: Math.log(a! / p!) / (perYear * Math.log(1 + rate! / 100 / perYear)),
  };
}

export function cagr(start: number, end: number, years: number) {
  if (!(start > 0) || !(end > 0) || !(years > 0))
    throw new Error('Enter positive values.');
  return ((end / start) ** (1 / years) - 1) * 100;
}

// perYear 0 means simple interest paid at maturity.
export function fixedDeposit(
  principal: number,
  annualRate: number,
  years: number,
  perYear: number,
) {
  if (!(principal > 0) || annualRate < 0 || !(years > 0))
    throw new Error('Enter a positive amount and tenure.');
  const maturity = perYear
    ? compoundMaturity(principal, annualRate, years, perYear)
    : principal * (1 + (annualRate / 100) * years);
  return { maturity, interest: maturity - principal };
}

// Each instalment compounds quarterly, as most Indian banks calculate RDs.
export function recurringDeposit(
  monthly: number,
  annualRate: number,
  months: number,
) {
  if (!(monthly > 0) || annualRate < 0 || !(months > 0))
    throw new Error('Enter a positive deposit and tenure.');
  const quarterly = annualRate / 400;
  let maturity = 0;
  for (let i = 1; i <= months; i++)
    maturity += monthly * (1 + quarterly) ** ((months - i + 1) / 3);
  const invested = monthly * months;
  return { invested, maturity, interest: maturity - invested };
}

// Deposits are assumed to be made before the 5th of April each year.
export function ppf(yearly: number, annualRate: number, years: number) {
  if (!(yearly > 0) || annualRate < 0 || !(years > 0))
    throw new Error('Enter a positive deposit and tenure.');
  if (yearly > 150000) throw new Error('PPF accepts at most ₹1,50,000 a year.');
  let balance = 0;
  for (let year = 1; year <= years; year++)
    balance = (balance + yearly) * (1 + annualRate / 100);
  const invested = yearly * years;
  return { invested, maturity: balance, interest: balance - invested };
}

export function gst(amount: number, ratePercent: number, inclusive: boolean) {
  if (!(amount >= 0) || !(ratePercent >= 0))
    throw new Error('Enter a non-negative amount and rate.');
  const base = inclusive ? amount / (1 + ratePercent / 100) : amount;
  const tax = round2(inclusive ? amount - base : (amount * ratePercent) / 100);
  const net = round2(base);
  const half = round2(tax / 2);
  return {
    net,
    tax,
    total: round2(net + tax),
    cgst: half,
    sgst: round2(tax - half),
  };
}

export interface ChitInput {
  value: number;
  months: number;
  commissionPercent: number;
  discountPercent: number;
}

function irr(flows: number[]) {
  const npv = (rate: number) =>
    flows.reduce((sum, flow, index) => sum + flow / (1 + rate) ** index, 0);
  let low = -0.9;
  let high = 100;
  if (npv(low) * npv(high) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    if (npv(low) * npv(mid) <= 0) high = mid;
    else low = mid;
  }
  return (low + high) / 2;
}

// Assumes a constant auction discount (none in the final month), the foreman
// commission is deducted from the discount, the remainder is shared equally as
// dividend, and a member who has taken the prize pays the full subscription.
export function chitFund(input: ChitInput) {
  const { value, months, commissionPercent, discountPercent } = input;
  if (!(value > 0) || !Number.isInteger(months) || months < 2 || months > 100)
    throw new Error('Enter a chit value and 2–100 months.');
  if (
    commissionPercent < 0 ||
    discountPercent < 0 ||
    discountPercent > 40 ||
    commissionPercent > 20
  )
    throw new Error('Use a commission up to 20% and a discount up to 40%.');
  const subscription = value / months;
  const commission = (value * commissionPercent) / 100;
  const auctions = Array.from({ length: months }, (_, index) => {
    const discount = index + 1 < months ? (value * discountPercent) / 100 : 0;
    const dividend = discount
      ? Math.max(0, (discount - commission) / months)
      : 0;
    return {
      month: index + 1,
      discount,
      dividend,
      installment: subscription - dividend,
    };
  });
  const installmentsFor = (win: (typeof auctions)[number]) =>
    auctions.map((month) =>
      month.month < win.month ? month.installment : subscription,
    );
  const flowsFor = (win: (typeof auctions)[number]) =>
    installmentsFor(win).map(
      (paid, index) =>
        -paid + (index + 1 === win.month ? value - win.discount : 0),
    );
  // Compared with waiting for the final month, taking the prize early is a
  // loan: cash arrives now and extra money is repaid later (one sign change).
  const waiting = flowsFor(auctions[months - 1]);
  const outcomes = auctions.map((win) => {
    const monthlyRate =
      win.month === months
        ? null
        : irr(flowsFor(win).map((flow, index) => flow - waiting[index]));
    return {
      month: win.month,
      received: value - win.discount,
      paid: installmentsFor(win).reduce((sum, amount) => sum + amount, 0),
      annualRate:
        monthlyRate === null ? null : ((1 + monthlyRate) ** 12 - 1) * 100,
    };
  });
  return { subscription, commission, auctions, outcomes };
}

export function slabTax(income: number, slabs: Slab[]) {
  let tax = 0;
  let lower = 0;
  for (const { upTo, rate } of slabs) {
    if (income > lower) tax += (Math.min(income, upTo) - lower) * rate;
    lower = upTo;
  }
  return tax;
}

const newSlabs: Slab[] = [
  { upTo: 400000, rate: 0 },
  { upTo: 800000, rate: 0.05 },
  { upTo: 1200000, rate: 0.1 },
  { upTo: 1600000, rate: 0.15 },
  { upTo: 2000000, rate: 0.2 },
  { upTo: 2400000, rate: 0.25 },
  { upTo: Infinity, rate: 0.3 },
];

function oldSlabs(age: 'regular' | 'senior' | 'super'): Slab[] {
  const exempt =
    age === 'regular' ? 250000 : age === 'senior' ? 300000 : 500000;
  return [
    { upTo: exempt, rate: 0 },
    { upTo: 500000, rate: 0.05 },
    { upTo: 1000000, rate: 0.2 },
    { upTo: Infinity, rate: 0.3 },
  ].filter(
    (slab, index, all) => index === 0 || slab.upTo > all[index - 1].upTo,
  );
}

export function incomeTax(
  gross: number,
  deductions: number,
  age: 'regular' | 'senior' | 'super',
) {
  if (!(gross >= 0) || !(deductions >= 0))
    throw new Error('Enter non-negative amounts.');
  const newTaxable = Math.max(0, gross - 75000);
  let newTax = slabTax(newTaxable, newSlabs);
  if (newTaxable <= 1200000) newTax = 0;
  else newTax = Math.min(newTax, newTaxable - 1200000);
  const oldTaxable = Math.max(0, gross - 50000 - deductions);
  let oldTax = slabTax(oldTaxable, oldSlabs(age));
  if (oldTaxable <= 500000) oldTax = 0;
  const withCess = (tax: number) => Math.round(tax * 1.04);
  return {
    newRegime: { taxable: newTaxable, tax: withCess(newTax) },
    oldRegime: { taxable: oldTaxable, tax: withCess(oldTax) },
  };
}
