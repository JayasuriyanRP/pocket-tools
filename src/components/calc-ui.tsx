import type { ReactNode } from 'react';

export function Field({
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

export function Pick<T extends string>({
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

export function Results({
  error,
  children,
}: {
  error: string;
  children?: ReactNode;
}) {
  return (
    <div className="fin-results" role="status" aria-live="polite">
      {error ? <p className="error">{error}</p> : children}
    </div>
  );
}

export function attempt<T>(run: () => T): { value?: T; error: string } {
  try {
    return { value: run(), error: '' };
  } catch (failure) {
    return {
      error: failure instanceof Error ? failure.message : 'Invalid input.',
    };
  }
}

export const num = (text: string) => (text.trim() === '' ? NaN : Number(text));
