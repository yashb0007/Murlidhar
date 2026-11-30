'use client';

import React, { useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

interface PinGateModalProps {
  open: boolean;
  onClose: () => void;
}

export function PinGateModal({ open, onClose }: PinGateModalProps) {
  const { loginWithPin } = useMurlidhar();
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<'CASHIER' | 'OWNER'>('CASHIER');
  const [error, setError] = useState('');
  const showLocalOwnerLogin = process.env.NODE_ENV === 'development';

  if (!open) return null;

  const handleDigit = async (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError('');
    if (next.length === 4) {
      const res = await loginWithPin(next, role);
      if (res.ok) {
        setPin('');
        onClose();
      } else {
        setError(res.error || 'Wrong PIN');
        setTimeout(() => setPin(''), 300);
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-sm">
            <Lock className="w-5 h-5 text-action" />
            <h2 className="font-h2 text-h2 text-ink">Who&apos;s on the counter?</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="w-tap h-tap rounded-full inline-flex items-center justify-center hover:bg-surface-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="font-body text-body-sm text-muted">
          Enter your staff PIN. Your name is recorded with each counter action.
        </p>

        {showLocalOwnerLogin && (
          <label className="flex flex-col gap-xs font-label text-label text-ink">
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

        {/* 4 x 64px PIN boxes */}
        <div className="flex items-center justify-center gap-sm py-xs">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-16 h-16 rounded-md border-2 flex items-center justify-center font-mono text-[28px] font-bold ${
                pin[idx] ? 'border-action bg-action-tint text-action' : 'border-hairline bg-surface-2'
              }`}
            >
              {pin[idx] ? '•' : ''}
            </div>
          ))}
        </div>

        {error && (
          <p className="font-label text-label text-danger text-center">{error}</p>
        )}

        {/* Numeric Keypad with 72px keys */}
        <div className="grid grid-cols-3 gap-sm">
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
      </div>
    </div>
  );
}
