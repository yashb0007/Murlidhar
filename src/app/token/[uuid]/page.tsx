'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Info, Phone, XCircle } from 'lucide-react';
import { useCustomer } from '@/frontend/features/customer/useCustomer';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { SHOP_INFO } from '@/shared/menu-data';
import { OrderToken } from '@/shared/types';

const REJECT_REASONS: Record<string, string> = {
  UNPAID: 'It was not paid at the counter. Place a new order if you still want food.',
  CANCELLED: 'It was cancelled at the counter. Place a new order if you still want food.',
};

const STEPS = ['Order placed', 'Pay at counter', 'Paid'];

function OrderProgress({ paid }: { paid: boolean }) {
  const current = paid ? STEPS.length : 1;
  return (
    <ol className="grid grid-cols-3">
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className={`relative flex flex-col items-center gap-sm text-center font-label text-caption ${
            index <= current ? 'text-ink' : 'text-muted'
          }`}
        >
          {index > 0 && (
            <span className="absolute right-1/2 top-3 h-0.5 w-full bg-hairline">
              <span
                className={`block h-full origin-left bg-success transition-transform duration-300 ease-out ${
                  index < current ? '' : index === current ? 'scale-x-50' : 'scale-x-0'
                }`}
              />
            </span>
          )}
          <span
            className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
              index < current
                ? 'border-success bg-success text-surface'
                : index === current
                  ? 'border-brand bg-surface'
                  : 'border-control bg-surface'
            }`}
          >
            {index < current && <Check className="pop h-3.5 w-3.5" strokeWidth={3} />}
            {index === current && <span className="h-2 w-2 rounded-full bg-brand" />}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-surface-2 pb-xl">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-xs border-b border-hairline bg-surface px-xs py-xs">
        <Link href="/" aria-label="Back to menu" className="icon-btn">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="truncate font-h2 text-h3 text-ink">{SHOP_INFO.name}</h1>
        <a href={SHOP_INFO.phoneHref} aria-label={`Call ${SHOP_INFO.phone}`} className="icon-btn">
          <Phone className="h-5 w-5" />
        </a>
      </header>
      <main className="flex flex-1 flex-col gap-md px-phone-gutter py-md">{children}</main>
    </div>
  );
}

export default function TokenPage() {
  const params = useParams<{ uuid: string }>();
  const { loadToken } = useMurlidhar();
  const { customer } = useCustomer();
  const [token, setToken] = useState<OrderToken | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const refresh = async () => {
      const value = await loadToken(params.uuid);
      if (!active) return;
      if (value) setToken(value);
      setLoading(false);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadToken, params.uuid]);

  if (loading) {
    return (
      <Frame>
        <div role="status" aria-label="Loading your order" className="card flex flex-col items-center gap-md p-lg">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton h-[60px] w-52" />
          <div className="skeleton h-7 w-40" />
          <div className="skeleton h-14 w-full" />
        </div>
      </Frame>
    );
  }

  if (!token) {
    return (
      <Frame>
        <div className="card flex flex-col items-center gap-md p-lg text-center">
          <h2 className="font-h2 text-h2 text-ink">Order not found</h2>
          <p className="font-body text-body-sm text-muted">Check the link, or ask the cashier to find your order.</p>
          <Link href="/" className="btn btn-primary w-full">Back to menu</Link>
        </div>
      </Frame>
    );
  }

  const paid = token.status === 'APPROVED_PAID';
  const closed = token.status === 'REJECTED' || token.status === 'VOIDED';
  const expired = token.status === 'EXPIRED';
  const rewardInr = token.rewardAppliedInr || 0;
  const toPay = token.totalInr - rewardInr;

  return (
    <Frame>
      <section className="card rise-in flex flex-col gap-lg p-lg" aria-live="polite">
        <div className="flex flex-col items-center gap-sm text-center">
          <p className="font-body text-body-sm text-muted">Your order number</p>
          <p className={`font-display text-token tabular-nums ${closed || expired ? 'text-muted' : 'text-ink'}`}>
            {token.tokenCode}
          </p>
          {paid && (
            <p className="flex items-center gap-sm font-h2 text-h2 text-success">
              <CheckCircle2 className="pop h-6 w-6" />
              Paid ₹{toPay} by {token.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'cash'}
            </p>
          )}
          {!paid && !closed && !expired && (
            <>
              <p className="font-h2 text-h2 text-ink">Pay ₹{toPay} at the counter</p>
              <p className="font-body text-body-sm text-muted">Show this number. Your order goes ahead once the counter approves it.</p>
            </>
          )}
        </div>

        {(closed || expired) && (
          <div className="flex flex-col gap-md rounded-sm bg-danger-tint p-md">
            <div className="flex gap-sm text-danger">
              {expired ? <AlertTriangle className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}
              <div>
                <p className="font-body text-body font-semibold">
                  {expired
                    ? 'This order has expired'
                    : token.status === 'VOIDED'
                      ? 'Order voided'
                      : 'Order rejected'}
                </p>
                <p className="font-body text-body-sm text-ink-2">
                  {expired
                    ? 'If you already paid, ask the cashier to look up this number.'
                    : REJECT_REASONS[token.rejectReason ?? ''] || 'Place a new order if you still want food.'}
                </p>
              </div>
            </div>
            <Link href="/" className="btn btn-secondary w-full">Order again</Link>
          </div>
        )}

        {!closed && !expired && <OrderProgress paid={paid} />}
      </section>

      {token.adjustedNote && (
        <p className="card rise-in flex gap-sm p-md font-body text-body-sm text-ink">
          <Info className="h-5 w-5 shrink-0 text-muted" />
          {token.adjustedNote}
        </p>
      )}

      <section className="card p-md">
        <h2 className="font-h2 text-h3 text-ink">Order items</h2>
        <ul className="pt-xs">
          {token.items.map((item) => (
            <li key={item.menuItemId} className="flex items-baseline justify-between gap-sm py-sm">
              <span className="font-body text-body text-ink">
                {item.name} <span className="text-muted">×{item.qty}</span>
              </span>
              <span className="font-price text-price tabular-nums text-ink">₹{item.priceInr * item.qty}</span>
            </li>
          ))}
          {rewardInr > 0 && (
            <li className="flex items-baseline justify-between gap-sm py-sm font-body text-body text-success">
              Stamp reward
              <span className="font-price text-price tabular-nums">−₹{rewardInr}</span>
            </li>
          )}
        </ul>
        <p className="flex items-baseline justify-between border-t border-hairline pt-3 font-h2 text-h3 text-ink">
          Total
          <span className="tabular-nums">₹{toPay}</span>
        </p>
      </section>

      {!paid && !closed && customer === null && (
        <p className="text-center font-body text-caption text-muted">
          Want a stamp for this order?{' '}
          <Link href="/account" className="underline underline-offset-2">Create an account</Link>{' '}
          with the same number before you pay.
        </p>
      )}
    </Frame>
  );
}
