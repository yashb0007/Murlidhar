'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { Customer, useCustomer } from '@/frontend/features/customer/useCustomer';
import { apiRequest } from '@/frontend/state/api';

const STAMPS_FOR_REWARD = 5;

function SignInForm({ onSignedIn }: { onSignedIn: (customer: Customer) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { customer } = await apiRequest<{ customer: Customer }>('/api/account', {
        method: 'POST',
        body: JSON.stringify({ name, phone }),
      });
      onSignedIn(customer);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-in failed.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card flex flex-col gap-md p-lg">
      <div>
        <h2 className="font-h1 text-h1 text-ink">Collect stamps</h2>
        <p className="mt-sm font-body text-body text-ink-2">
          5 stamps get you up to ₹50 off. Approved orders of ₹100 or more can earn one.
        </p>
      </div>
      <label className="flex flex-col gap-xs font-label text-label text-ink">
        Name
        <input
          type="text"
          autoComplete="given-name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="field"
        />
      </label>
      <PhoneField
        id="account-phone"
        label="Mobile number"
        value={phone}
        onChange={(digits) => {
          setPhone(digits);
          setError('');
        }}
        hint="New here? This creates your account."
      />
      {error && <p role="alert" className="font-body text-body-sm text-danger">{error}</p>}
      <StateButton
        type="submit"
        state={busy ? 'busy' : 'idle'}
        busyLabel="Opening…"
        disabled={name.trim().length < 2 || !/^[6-9]\d{9}$/.test(phone)}
        className="btn-lg btn-primary w-full"
      >
        Continue
      </StateButton>
      <p className="text-center font-body text-caption text-muted">
        <Link href="/privacy" className="underline underline-offset-2">How we use your number</Link>
      </p>
    </form>
  );
}

function AccountCard({ customer, onSignOut }: { customer: Customer; onSignOut: () => Promise<void> }) {
  const stamps = Math.min(customer.stamps, STAMPS_FOR_REWARD);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <section aria-label="Your counts" className="card rise-in p-lg">
        <h2 className="truncate font-h2 text-h2 text-ink">Hi, {customer.name}</h2>
        <dl className="mt-lg grid grid-cols-2">
          <div className="flex flex-col-reverse">
            <dt className="font-body text-body-sm text-muted">{customer.orders === 1 ? 'Order' : 'Orders'}</dt>
            <dd className="font-display text-display tabular-nums text-ink">{customer.orders}</dd>
          </div>
          <div className="flex flex-col-reverse border-l border-hairline pl-lg">
            <dt className="font-body text-body-sm text-muted">of {STAMPS_FOR_REWARD} stamps</dt>
            <dd className="font-display text-display tabular-nums text-ink">{stamps}</dd>
          </div>
        </dl>
        <div aria-hidden="true" className="mt-lg grid grid-cols-5 gap-sm">
          {Array.from({ length: STAMPS_FOR_REWARD }, (_, index) => (
            <span
              key={index}
              className={`flex aspect-square items-center justify-center rounded-full border-2 ${
                index < stamps ? 'border-brand bg-brand text-surface' : 'border-control text-muted'
              }`}
            >
              {index < stamps
                ? <Check className="pop h-5 w-5" strokeWidth={3} style={{ animationDelay: `${index * 40}ms` }} />
                : <span className="font-price text-price tabular-nums">{index + 1}</span>}
            </span>
          ))}
        </div>
        <p className="mt-md font-body text-body-sm text-ink-2">
          {stamps === STAMPS_FOR_REWARD
            ? 'Your reward is ready. Ask at the counter for up to ₹50 off.'
            : 'Orders and stamps are added when the counter approves your order.'}
        </p>
      </section>
      <StateButton
        type="button"
        state={busy ? 'busy' : 'idle'}
        busyLabel="Signing out…"
        onClick={async () => {
          setBusy(true);
          await onSignOut();
          setBusy(false);
        }}
        className="btn-secondary w-full"
      >
        Sign out
      </StateButton>
    </>
  );
}

export default function AccountPage() {
  const { customer, setCustomer, error } = useCustomer();
  const [signOutError, setSignOutError] = useState('');

  const signOut = async () => {
    try {
      await apiRequest('/api/account', { method: 'DELETE' });
      setCustomer(null);
      setSignOutError('');
    } catch (reason) {
      setSignOutError(reason instanceof Error ? reason.message : 'Unable to sign out.');
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-surface-2 pb-xl">
      <header className="flex items-center gap-xs border-b border-hairline bg-surface px-xs py-xs">
        <Link href="/" aria-label="Back to menu" className="icon-btn">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">Account</h1>
      </header>
      <main className="flex flex-1 flex-col gap-md px-phone-gutter py-md">
        {(error || signOutError) && (
          <p role="alert" className="rounded-md bg-danger-tint p-md font-body text-body-sm text-danger">{error || signOutError}</p>
        )}
        {customer === undefined ? (
          <div role="status" aria-label="Loading your account" className="skeleton h-80" />
        ) : customer ? (
          <AccountCard customer={customer} onSignOut={signOut} />
        ) : (
          <SignInForm onSignedIn={setCustomer} />
        )}
      </main>
    </div>
  );
}
