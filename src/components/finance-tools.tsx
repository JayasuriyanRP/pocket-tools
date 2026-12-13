import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  cagr,
  chitFund,
  emi,
  fixedDeposit,
  gst,
  incomeTax,
  inr,
  inrWords,
  ppf,
  recurringDeposit,
  sip,
  solveInterest,
} from '../finance.ts';

function Field({
  label,
  value,
  onChange,
  hint,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  placeholder?: string;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Pick<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={(event) => {
          const next = options.find(([key]) => key === event.target.value);
          if (next) onChange(next[0]);
        }}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Stat({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  const words = !value.startsWith('₹') ? '' : inrWords(parseMoney(value));
  return (
    <div className={`fin-stat ${strong ? 'strong' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {words && <small>{words}</small>}
    </div>
  );
}

function parseMoney(text: string) {
  return Number(text.replace(/[^\d.-]/g, ''));
}

function Results({ error, children }: { error: string; children?: ReactNode }) {
  return (
    <div className="fin-results" role="status" aria-live="polite">
      {error ? <p className="error">{error}</p> : children}
    </div>
  );
}

function attempt<T>(run: () => T): { value?: T; error: string } {
  try {
    return { value: run(), error: '' };
  } catch (failure) {
    return {
      error: failure instanceof Error ? failure.message : 'Invalid input.',
    };
  }
}

const num = (text: string) => (text.trim() === '' ? NaN : Number(text));
const optional = (text: string) =>
  text.trim() === '' ? undefined : Number(text);

function EmiCalculator() {
  const [amount, setAmount] = useState('2500000');
  const [rate, setRate] = useState('8.5');
  const [years, setYears] = useState('20');
  const { value, error } = attempt(() =>
    emi(num(amount), num(rate), Math.round(num(years) * 12)),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Field label="Loan amount (₹)" value={amount} onChange={setAmount} />
        <Field
          label="Interest rate (% a year)"
          value={rate}
          onChange={setRate}
        />
        <Field label="Tenure (years)" value={years} onChange={setYears} />
      </div>
      <Results error={error}>
        {value && (
          <>
            <div className="fin-grid">
              <Stat label="Monthly EMI" value={inr(value.emi)} strong />
              <Stat label="Total interest" value={inr(value.interest)} />
              <Stat label="Total payment" value={inr(value.total)} />
            </div>
            <table className="fin-table">
              <caption>Year-wise breakup</caption>
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Principal</th>
                  <th>Interest</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {value.yearly.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{inr(row.principal)}</td>
                    <td>{inr(row.interest)}</td>
                    <td>{inr(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Results>
    </>
  );
}

function SipCalculator() {
  const [monthly, setMonthly] = useState('10000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('15');
  const [step, setStep] = useState('0');
  const { value, error } = attempt(() =>
    sip(num(monthly), num(rate), num(years), num(step)),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Field
          label="Monthly investment (₹)"
          value={monthly}
          onChange={setMonthly}
        />
        <Field
          label="Expected return (% a year)"
          value={rate}
          onChange={setRate}
        />
        <Field label="Period (years)" value={years} onChange={setYears} />
        <Field
          label="Yearly step-up (%)"
          value={step}
          onChange={setStep}
          hint="Raise the monthly amount by this much every year."
        />
      </div>
      <Results error={error}>
        {value && (
          <div className="fin-grid">
            <Stat label="Future value" value={inr(value.value)} strong />
            <Stat label="Amount invested" value={inr(value.invested)} />
            <Stat label="Estimated gains" value={inr(value.gain)} />
          </div>
        )}
        <p className="hint">
          Deposits are assumed at the start of each month with monthly
          compounding. Market returns are not guaranteed.
        </p>
      </Results>
    </>
  );
}

const frequencies: [string, string][] = [
  ['1', 'Yearly'],
  ['2', 'Half-yearly'],
  ['4', 'Quarterly'],
  ['12', 'Monthly'],
];

function InterestSolver() {
  const [principal, setPrincipal] = useState('100000');
  const [maturity, setMaturity] = useState('');
  const [rate, setRate] = useState('7');
  const [years, setYears] = useState('5');
  const [freq, setFreq] = useState('4');
  const { value, error } = attempt(() =>
    solveInterest(
      {
        principal: optional(principal),
        maturity: optional(maturity),
        rate: optional(rate),
        years: optional(years),
      },
      Number(freq),
    ),
  );
  const format = (target: string, amount: number) =>
    target === 'rate'
      ? `${amount.toFixed(2)}% a year`
      : target === 'years'
        ? `${amount.toFixed(2)} years`
        : inr(amount);
  return (
    <>
      <div className="tool-fields fin-form">
        <Field
          label="Principal (₹)"
          value={principal}
          onChange={setPrincipal}
        />
        <Field
          label="Maturity amount (₹)"
          value={maturity}
          onChange={setMaturity}
        />
        <Field
          label="Interest rate (% a year)"
          value={rate}
          onChange={setRate}
        />
        <Field label="Time (years)" value={years} onChange={setYears} />
        <Pick
          label="Compounding"
          value={freq}
          options={frequencies}
          onChange={setFreq}
        />
      </div>
      <p className="hint">
        Leave exactly one of the four fields empty and it will be calculated.
      </p>
      <Results error={error}>
        {value && (
          <div className="fin-grid">
            <Stat
              label={`Calculated ${value.target}`}
              value={format(value.target, value.value)}
              strong
            />
          </div>
        )}
      </Results>
    </>
  );
}

function CagrCalculator() {
  const [start, setStart] = useState('100000');
  const [end, setEnd] = useState('250000');
  const [years, setYears] = useState('8');
  const { value, error } = attempt(() =>
    cagr(num(start), num(end), num(years)),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Field label="Starting value (₹)" value={start} onChange={setStart} />
        <Field label="Ending value (₹)" value={end} onChange={setEnd} />
        <Field label="Years" value={years} onChange={setYears} />
      </div>
      <Results error={error}>
        {value !== undefined && (
          <div className="fin-grid">
            <Stat label="CAGR" value={`${value.toFixed(2)}% a year`} strong />
          </div>
        )}
      </Results>
    </>
  );
}

function DepositCalculator() {
  const [kind, setKind] = useState<'fd' | 'rd'>('fd');
  const [amount, setAmount] = useState('100000');
  const [rate, setRate] = useState('7.1');
  const [years, setYears] = useState('5');
  const [freq, setFreq] = useState('4');
  const fd = attempt(() =>
    fixedDeposit(num(amount), num(rate), num(years), Number(freq)),
  );
  const rd = attempt(() =>
    recurringDeposit(num(amount), num(rate), Math.round(num(years) * 12)),
  );
  const current = kind === 'fd' ? fd : rd;
  return (
    <>
      <div className="tool-fields fin-form">
        <Pick
          label="Deposit type"
          value={kind}
          options={[
            ['fd', 'Fixed deposit (FD)'],
            ['rd', 'Recurring deposit (RD)'],
          ]}
          onChange={setKind}
        />
        <Field
          label={kind === 'fd' ? 'Deposit amount (₹)' : 'Monthly deposit (₹)'}
          value={amount}
          onChange={setAmount}
        />
        <Field
          label="Interest rate (% a year)"
          value={rate}
          onChange={setRate}
        />
        <Field label="Tenure (years)" value={years} onChange={setYears} />
        {kind === 'fd' && (
          <Pick
            label="Interest payout"
            value={freq}
            options={[...frequencies, ['0', 'Simple, at maturity']]}
            onChange={setFreq}
          />
        )}
      </div>
      <Results error={current.error}>
        {kind === 'fd' && fd.value && (
          <div className="fin-grid">
            <Stat
              label="Maturity value"
              value={inr(fd.value.maturity)}
              strong
            />
            <Stat label="Interest earned" value={inr(fd.value.interest)} />
          </div>
        )}
        {kind === 'rd' && rd.value && (
          <div className="fin-grid">
            <Stat
              label="Maturity value"
              value={inr(rd.value.maturity)}
              strong
            />
            <Stat label="Total deposited" value={inr(rd.value.invested)} />
            <Stat label="Interest earned" value={inr(rd.value.interest)} />
          </div>
        )}
        <p className="hint">
          RD instalments compound quarterly, as most banks calculate them. TDS
          and tax on interest are not included.
        </p>
      </Results>
    </>
  );
}

function PpfCalculator() {
  const [yearly, setYearly] = useState('150000');
  const [rate, setRate] = useState('7.1');
  const [years, setYears] = useState('15');
  const { value, error } = attempt(() =>
    ppf(num(yearly), num(rate), Math.round(num(years))),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Field
          label="Yearly deposit (₹)"
          value={yearly}
          onChange={setYearly}
          hint="Maximum ₹1,50,000 a year."
        />
        <Field
          label="Interest rate (% a year)"
          value={rate}
          onChange={setRate}
          hint="The government revises this every quarter."
        />
        <Field
          label="Years"
          value={years}
          onChange={setYears}
          hint="Standard tenure is 15 years."
        />
      </div>
      <Results error={error}>
        {value && (
          <div className="fin-grid">
            <Stat label="Maturity value" value={inr(value.maturity)} strong />
            <Stat label="Total deposited" value={inr(value.invested)} />
            <Stat label="Interest earned" value={inr(value.interest)} />
          </div>
        )}
        <p className="hint">
          Assumes the full amount is deposited before 5 April each year. PPF
          interest is tax-free.
        </p>
      </Results>
    </>
  );
}

const slabs = ['0', '0.25', '3', '5', '12', '18', '28', '40'];

function GstCalculator() {
  const [amount, setAmount] = useState('1000');
  const [slab, setSlab] = useState('18');
  const [custom, setCustom] = useState('');
  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [intra, setIntra] = useState<'intra' | 'inter'>('intra');
  const rate = custom.trim() ? num(custom) : Number(slab);
  const { value, error } = attempt(() =>
    gst(num(amount), rate, mode === 'remove'),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Pick
          label="Calculation"
          value={mode}
          options={[
            ['add', 'Add GST to a price'],
            ['remove', 'Remove GST from a price'],
          ]}
          onChange={setMode}
        />
        <Field
          label={
            mode === 'add' ? 'Price before GST (₹)' : 'Price including GST (₹)'
          }
          value={amount}
          onChange={setAmount}
        />
        <Pick
          label="GST rate"
          value={slab}
          options={slabs.map((value) => [value, `${value}%`])}
          onChange={setSlab}
        />
        <Field
          label="Custom rate (%)"
          value={custom}
          onChange={setCustom}
          hint="Overrides the rate above."
        />
        <Pick
          label="Supply"
          value={intra}
          options={[
            ['intra', 'Within a state (CGST + SGST)'],
            ['inter', 'Between states (IGST)'],
          ]}
          onChange={setIntra}
        />
      </div>
      <Results error={error}>
        {value && (
          <>
            <div className="fin-grid">
              <Stat label="Price before GST" value={inr(value.net, 2)} />
              <Stat label="GST" value={inr(value.tax, 2)} />
              <Stat label="Price with GST" value={inr(value.total, 2)} strong />
            </div>
            <div className="fin-grid">
              {intra === 'intra' ? (
                <>
                  <Stat label="CGST" value={inr(value.cgst, 2)} />
                  <Stat label="SGST / UTGST" value={inr(value.sgst, 2)} />
                </>
              ) : (
                <Stat label="IGST" value={inr(value.tax, 2)} />
              )}
            </div>
          </>
        )}
        <p className="hint">
          Slabs follow the current GST rates (0.25%, 3%, 5%, 18% and 40%); the
          older 12% and 28% slabs are kept for past invoices. Confirm the rate
          for your item on the GST portal.
        </p>
      </Results>
    </>
  );
}

function ChitCalculator() {
  const [chit, setChit] = useState('1000000');
  const [months, setMonths] = useState('40');
  const [commission, setCommission] = useState('5');
  const [discount, setDiscount] = useState('20');
  const { value, error } = attempt(() =>
    chitFund({
      value: num(chit),
      months: num(months),
      commissionPercent: num(commission),
      discountPercent: num(discount),
    }),
  );
  return (
    <>
      <div className="tool-fields fin-form">
        <Field label="Chit value (₹)" value={chit} onChange={setChit} />
        <Field
          label="Duration (months)"
          value={months}
          onChange={setMonths}
          hint="Equals the number of members."
        />
        <Field
          label="Foreman commission (%)"
          value={commission}
          onChange={setCommission}
          hint="Usually 5% of chit value."
        />
        <Field
          label="Average auction discount (%)"
          value={discount}
          onChange={setDiscount}
          hint="Share of the chit value given up by the monthly bidder."
        />
      </div>
      <Results error={error}>
        {value && (
          <>
            <div className="fin-grid">
              <Stat
                label="Monthly subscription"
                value={inr(value.subscription)}
                strong
              />
              <Stat label="Foreman commission" value={inr(value.commission)} />
              <Stat
                label="Dividend per month"
                value={inr(value.auctions[0].dividend)}
              />
              <Stat
                label="Instalment before prize"
                value={inr(value.auctions[0].installment)}
              />
            </div>
            <table className="fin-table">
              <caption>
                If you take the prize in month… (effective annual rate)
              </caption>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>You receive</th>
                  <th>You pay in total</th>
                  <th>Effective rate</th>
                </tr>
              </thead>
              <tbody>
                {value.outcomes.map((row) => (
                  <tr key={row.month}>
                    <td>{row.month}</td>
                    <td>{inr(row.received)}</td>
                    <td>{inr(row.paid)}</td>
                    <td>
                      {row.annualRate === null
                        ? '—'
                        : `${row.annualRate.toFixed(1)}% a year`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">
              Assumes a constant discount (none in the final month), commission
              deducted from the discount, the rest shared equally as dividend,
              and full subscription after you take the prize. Chit terms vary by
              company and state, so check your agreement. The rate is the
              yearly cost of taking the prize early instead of waiting for the
              final month (when there is no discount); the last month has none.
            </p>
          </>
        )}
      </Results>
    </>
  );
}

function IncomeTaxCalculator() {
  const [gross, setGross] = useState('1500000');
  const [deductions, setDeductions] = useState('150000');
  const [age, setAge] = useState<'regular' | 'senior' | 'super'>('regular');
  const { value, error } = attempt(() =>
    incomeTax(num(gross), num(deductions), age),
  );
  const better =
    value && value.newRegime.tax <= value.oldRegime.tax ? 'new' : 'old';
  return (
    <>
      <div className="tool-fields fin-form">
        <Field
          label="Annual salary / income (₹)"
          value={gross}
          onChange={setGross}
          hint="Before the standard deduction."
        />
        <Field
          label="Old-regime deductions (₹)"
          value={deductions}
          onChange={setDeductions}
          hint="80C, 80D, HRA, home-loan interest, etc."
        />
        <Pick
          label="Age"
          value={age}
          options={[
            ['regular', 'Below 60'],
            ['senior', '60 to 79'],
            ['super', '80 or above'],
          ]}
          onChange={setAge}
        />
      </div>
      <Results error={error}>
        {value && (
          <>
            <div className="fin-grid">
              <Stat
                label={`New regime${better === 'new' ? ' · better' : ''}`}
                value={inr(value.newRegime.tax)}
                strong={better === 'new'}
              />
              <Stat
                label={`Old regime${better === 'old' ? ' · better' : ''}`}
                value={inr(value.oldRegime.tax)}
                strong={better === 'old'}
              />
              <Stat
                label="You save"
                value={inr(Math.abs(value.newRegime.tax - value.oldRegime.tax))}
              />
            </div>
            <p className="hint">
              Taxable income: {inr(value.newRegime.taxable)} (new),{' '}
              {inr(value.oldRegime.taxable)} (old). Includes 4% cess and the
              section 87A rebate; surcharge for incomes above ₹50 lakh and
              capital gains are not included. Uses the FY 2025-26 slabs, so
              verify against the latest Finance Act. An estimate, not tax
              advice.
            </p>
          </>
        )}
      </Results>
    </>
  );
}

const calculators: Record<string, () => ReactNode> = {
  'emi-calculator': () => <EmiCalculator />,
  'sip-calculator': () => <SipCalculator />,
  'interest-solver': () => (
    <>
      <InterestSolver />
      <h3 className="fin-heading">Growth rate (CAGR)</h3>
      <CagrCalculator />
    </>
  ),
  'deposit-calculator': () => <DepositCalculator />,
  'ppf-calculator': () => <PpfCalculator />,
  'gst-calculator': () => <GstCalculator />,
  'chit-fund-calculator': () => <ChitCalculator />,
  'income-tax-calculator': () => <IncomeTaxCalculator />,
};

export default function FinanceTool({ id }: { id: string }) {
  return <>{calculators[id]?.()}</>;
}
