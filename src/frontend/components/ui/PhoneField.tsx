import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

interface PhoneFieldProps {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (digits: string) => void;
  error?: string;
  hint?: ReactNode;
  disabled?: boolean;
}

/** Keeps the 10 local digits, including from a pasted +91 or 0 prefix. */
function toLocalDigits(input: string) {
  const digits = input.replace(/\D/g, '');
  const local = digits.length > 10 ? digits.replace(/^(?:91|0)/, '') : digits;
  return local.slice(0, 10);
}

export function PhoneField({ id, label, value, onChange, error, hint, disabled }: PhoneFieldProps) {
  const message =
    error || (/^[0-5]/.test(value) ? 'Mobile numbers start with 6, 7, 8 or 9.' : '');
  const valid = !message && value.length === 10;

  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={id} className="font-label text-label text-ink">{label}</label>
      <div className={`field ${message ? 'shake border-danger' : ''}`}>
        <span className="text-muted">+91</span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="10-digit number"
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(message)}
          aria-describedby={`${id}-help`}
          onChange={(event) => onChange(toLocalDigits(event.target.value))}
          className="tabular-nums"
        />
        {valid && <Check aria-label="Number complete" className="pop h-5 w-5 shrink-0 text-success" />}
      </div>
      <p
        id={`${id}-help`}
        aria-live="polite"
        className={`min-h-5 font-body text-caption ${message ? 'text-danger' : 'text-muted'}`}
      >
        {message || hint}
      </p>
    </div>
  );
}
