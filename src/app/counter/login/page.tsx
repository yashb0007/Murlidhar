'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Delete, MonitorSmartphone, AlertCircle, ArrowLeft } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { SHOP_INFO } from '@/shared/menu-data';

export default function StaffLoginPage() {
  const router = useRouter();
  const { loginWithPin } = useMurlidhar();

  const [pin, setPin] = useState('');
  const [role, setRole] = useState<'CASHIER' | 'OWNER'>('CASHIER');
  const [error, setError] = useState('');
  const showLocalOwnerLogin = process.env.NODE_ENV === 'development';

  const handleDigit = async (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError('');
    if (next.length === 4) {
      const res = await loginWithPin(next, role);
      if (res.ok) {
        router.push(res.staff?.role === 'OWNER' ? '/owner' : '/counter');
      } else {
        setError(res.error || 'Wrong PIN. 3 tries left.');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-2">
      {/* Top Brand Strip */}
      <header className="bg-brand text-surface px-tablet-gutter py-md border-b border-brand-strong">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-md">
          <div className="flex items-center gap-sm">
            <Link
              href="/counter"
              aria-label="Back to counter"
              className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-brand-strong hover:opacity-90"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-h2 text-h2 text-surface">{SHOP_INFO.name}</h1>
              <p className="font-label text-label text-brand-tint">Counter Terminal</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-brand-strong text-surface font-label text-label">
            <MonitorSmartphone className="w-4 h-4" />
            <span>Shop Device</span>
          </span>
        </div>
      </header>

      <main className="flex-1 px-tablet-gutter py-lg flex flex-col items-center gap-lg max-w-xl w-full mx-auto">
        <section className="w-full bg-surface border border-hairline rounded-lg p-lg flex flex-col items-center gap-lg">
          <div className="text-center flex flex-col gap-xs">
            <h2 className="font-h1 text-h1 text-ink">Who&apos;s on the counter?</h2>
            <p className="font-body text-body text-muted">
              Your PIN puts your name on every approval.
            </p>
          </div>

          {showLocalOwnerLogin && (
            <label className="w-full max-w-xs flex flex-col gap-xs font-label text-label text-ink">
              Sign in as
              <select
                value={role}
                onChange={(event) => {
                  if (event.target.value === 'CASHIER' || event.target.value === 'OWNER') {
                    setRole(event.target.value);
                  }
                }}
                className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md"
              >
                <option value="CASHIER">Staff</option>
                <option value="OWNER">Owner (local test)</option>
              </select>
            </label>
          )}

          {/* 4-Digit PIN Boxes (64px each) */}
          <div className="flex items-center justify-center gap-md" role="group" aria-label="4-digit shift PIN">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-16 h-16 rounded-md flex items-center justify-center font-h1 text-h1 text-ink tabular-nums ${
                  pin[idx]
                    ? 'bg-surface-2 border-2 border-action'
                    : 'bg-surface-2 border border-hairline'
                }`}
              >
                {pin[idx] ? '•' : ''}
              </div>
            ))}
          </div>

          {error && (
            <div className="flex items-center gap-xs text-danger" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p className="font-body text-body-sm">{error}</p>
            </div>
          )}

          {/* Numeric Keypad (72px keys) */}
          <div className="grid grid-cols-3 gap-sm w-full max-w-xs">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-[72px] rounded-md bg-surface-2 border border-hairline font-h1 text-h1 text-ink hover:bg-hairline active:bg-action-tint"
              >
                {d}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-[72px] rounded-md bg-surface-2 border border-hairline font-h1 text-h1 text-ink hover:bg-hairline active:bg-action-tint"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Backspace"
              className="h-[72px] rounded-md bg-surface-2 border border-hairline inline-flex items-center justify-center text-ink hover:bg-hairline"
            >
              <Delete className="w-6 h-6" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
