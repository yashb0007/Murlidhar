'use client';

import { useState } from 'react';
import { HoldButton } from '@/frontend/components/ui/HoldButton';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { apiRequest } from '@/frontend/state/api';

/** For customers who ask the shop to delete their data, as the privacy page offers. */
export function EraseCustomer() {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  const erase = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiRequest<{ found: boolean; orders: number }>('/api/owner/customers/erase', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setMessage({
        text: result.found
          ? `Deleted. The number was removed from ${result.orders} ${result.orders === 1 ? 'order' : 'orders'}.`
          : 'Nothing is saved for this number.',
        failed: false,
      });
      setPhone('');
    } catch (reason) {
      setMessage({ text: reason instanceof Error ? reason.message : 'Unable to delete the data.', failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card grid gap-md p-md sm:p-lg lg:grid-cols-12">
      <div className="lg:col-span-7">
        <h2 className="font-h2 text-h3 text-ink">Delete a customer&apos;s data</h2>
        <p className="mt-xs font-body text-body-sm text-muted">
          Removes their account, number and stamps for good. Bills stay in your totals without the number.
        </p>
      </div>
      <div className="flex flex-col gap-sm lg:col-span-5">
        <PhoneField
          id="erase-phone"
          label="Customer mobile"
          value={phone}
          disabled={busy}
          onChange={(digits) => {
            setPhone(digits);
            setMessage(null);
          }}
        />
        <HoldButton
          action="delete"
          confirmMessage={`Delete all data for ${phone}? This cannot be undone.`}
          disabled={busy || !/^[6-9]\d{9}$/.test(phone)}
          onConfirm={() => void erase()}
        />
        <p role="status" className={`min-h-5 font-body text-caption ${message?.failed ? 'text-danger' : 'text-success'}`}>
          {message?.text}
        </p>
      </div>
    </section>
  );
}
