'use client';

import React, { useState } from 'react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

interface LinkCustomerFormProps {
  orderId: string;
  phoneLast4?: string | null;
  contactPhoneLast4?: string | null;
}

/** Attaches the phone a customer confirms or gives in person, so the order can earn and redeem stamps. */
export function LinkCustomerForm({ orderId, phoneLast4, contactPhoneLast4 }: LinkCustomerFormProps) {
  const { linkOrderCustomer } = useMurlidhar();
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  if (phoneLast4 && !editing) {
    return (
      <div className="flex items-center justify-between gap-sm font-body text-body-sm text-muted">
        <span>Loyalty phone ending {phoneLast4}</span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-tap px-sm font-label text-label text-action underline"
        >
          Change number
        </button>
      </div>
    );
  }

  const save = async (newPhone?: string) => {
    if (saving) return;
    setSaving(true);
    try {
      if (await linkOrderCustomer(orderId, newPhone)) {
        setPhone('');
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  if (contactPhoneLast4 && !editing) {
    return (
      <div className="flex flex-col gap-xs">
        <p className="font-body text-body-sm text-ink">
          Ask for the last 4 digits of their number. They should say <strong>{contactPhoneLast4}</strong>.
        </p>
        <div className="flex flex-wrap gap-sm">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            className="min-h-12 rounded-md border border-action px-md font-label text-label text-action disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Matches, link number'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setEditing(true)}
            className="min-h-12 px-sm font-label text-label text-action underline disabled:opacity-50"
          >
            Use another number
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save(phone);
      }}
      className="flex flex-col gap-xs"
    >
      <label htmlFor="loyalty-phone" className="font-label text-label text-ink">
        Customer mobile{' '}
        <span className="font-body text-body-sm font-normal text-muted">Optional · for loyalty stamps</span>
      </label>
      <div className="flex gap-sm">
        <div className="flex min-h-12 min-w-0 flex-1 items-center gap-sm rounded-md border border-hairline bg-surface px-md focus-within:border-action focus-within:ring-1 focus-within:ring-action">
          <span className="font-input text-input text-muted">+91</span>
          <input
            id="loyalty-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit number"
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
            className="w-full min-w-0 border-0 bg-transparent p-0 font-input text-input text-ink focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={phone.length !== 10 || saving}
          className="min-h-12 shrink-0 rounded-md border border-action px-md font-label text-label text-action disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Add'}
        </button>
      </div>
    </form>
  );
}
