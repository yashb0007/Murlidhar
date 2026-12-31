'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { StaffUser } from '@/shared/types';

const PIN_LENGTH = 4;

/** 4-digit staff PIN with an on-screen keypad. A physical keyboard works too. */
export function PinEntry({ onSuccess }: { onSuccess: (staff?: StaffUser) => void }) {
  const { loginWithPin } = useMurlidhar();
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<StaffUser['role']>('CASHIER');
  const [error, setError] = useState('');
  const checking = useRef(false);
  const showLocalOwnerLogin = process.env.NODE_ENV === 'development';

  const press = useCallback(
    async (key: string) => {
      if (checking.current) return;
      setError('');
      if (key === 'Backspace') {
        setPin(pin.slice(0, -1));
        return;
      }
      const next = pin + key;
      setPin(next);
      if (next.length < PIN_LENGTH) return;
      checking.current = true;
      const result = await loginWithPin(next, role);
      checking.current = false;
      setPin('');
      if (result.ok) onSuccess(result.staff);
      else setError(result.error || 'Wrong PIN. Try again.');
    },
    [pin, role, loginWithPin, onSuccess]
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLSelectElement) return;
      if (/^\d$/.test(event.key) || event.key === 'Backspace') void press(event.key);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [press]);

  const keyStyle =
    'btn h-16 border border-control bg-surface font-h1 text-h1 text-ink hover:bg-surface-2 active:bg-brand-tint';

  return (
    <div className="mx-auto flex w-full max-w-[280px] flex-col gap-md">
      {showLocalOwnerLogin && (
        <label className="flex flex-col gap-xs font-label text-label text-ink">
          Sign in as
          <select
            value={role}
            onChange={(event) => setRole(event.target.value === 'OWNER' ? 'OWNER' : 'CASHIER')}
            className="field"
          >
            <option value="CASHIER">Staff</option>
            <option value="OWNER">Owner (local test)</option>
          </select>
        </label>
      )}

      <div
        role="group"
        aria-label={`Staff PIN, ${pin.length} of ${PIN_LENGTH} digits entered`}
        className={`grid grid-cols-4 gap-sm ${error ? 'shake' : ''}`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <div
            key={index}
            className={`flex h-14 items-center justify-center rounded-md border bg-surface ${
              error ? 'border-danger' : index < pin.length ? 'border-brand' : 'border-control'
            }`}
          >
            {index < pin.length && <span className="pop h-3 w-3 rounded-full bg-ink" />}
          </div>
        ))}
      </div>

      <p role="alert" className="min-h-5 text-center font-body text-body-sm text-danger">{error}</p>

      <div className="grid grid-cols-3 gap-sm">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button key={digit} type="button" onClick={() => void press(digit)} className={keyStyle}>
            {digit}
          </button>
        ))}
        <button type="button" onClick={() => void press('0')} className={`${keyStyle} col-start-2`}>0</button>
        <button type="button" onClick={() => void press('Backspace')} aria-label="Delete last digit" className={keyStyle}>
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
