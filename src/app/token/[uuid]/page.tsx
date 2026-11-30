'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Phone,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Award,
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { SHOP_INFO } from '@/shared/menu-data';
import { OrderToken } from '@/shared/types';

export default function TokenPage() {
  const params = useParams<{ uuid: string }>();
  const { loadToken, customerStamps } = useMurlidhar();
  const [token, setToken] = useState<OrderToken | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadToken(params.uuid).then((value) => {
      if (!active) return;
      setToken(value);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadToken, params.uuid]);

  if (loading) {
    return (
      <div className="min-h-screen max-w-md mx-auto bg-surface-2 p-phone-gutter flex items-center justify-center">
        <p className="font-body text-body text-muted">Loading your order…</p>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen max-w-md mx-auto bg-surface-2 p-phone-gutter flex flex-col items-center justify-center gap-md text-center">
        <p className="font-h2 text-h2 text-ink">Token not found</p>
        <Link
          href="/"
          className="inline-flex items-center justify-center min-h-tap px-md rounded-md bg-action text-surface font-label text-label"
        >
          Back to menu
        </Link>
      </div>
    );
  }

  const isExpired = token.status === 'EXPIRED';
  const isApproved = token.status === 'APPROVED_PAID';
  const isRejected = token.status === 'REJECTED' || token.status === 'VOIDED';

  const qualifiesForStamp = token.totalInr >= SHOP_INFO.minStampInr;

  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col pb-xl">
      {/* Slim Header */}
      <header className="sticky top-0 z-20 bg-surface border-b border-hairline px-phone-gutter py-sm flex items-center justify-between gap-sm">
        <Link
          href="/"
          aria-label="Back to menu"
          className="w-tap h-tap inline-flex items-center justify-center rounded-full text-ink hover:bg-surface-2"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="font-h2 text-[17px] font-bold text-ink truncate">
            {SHOP_INFO.name}
          </h1>
        </div>
        <a
          href={SHOP_INFO.phoneHref}
          aria-label={`Call ${SHOP_INFO.phone}`}
          className="w-tap h-tap inline-flex items-center justify-center rounded-full bg-surface-2 text-ink border border-hairline"
        >
          <Phone className="w-5 h-5" />
        </a>
      </header>

      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        {/* Status Banners */}
        {isApproved && (
          <div className="rounded-lg bg-success-tint border border-success/30 p-md flex flex-col gap-sm">
            <div className="flex items-center gap-sm text-success">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-h2 text-[18px] font-bold">
                  Payment approved · {token.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'Cash'} ₹
                  {token.totalInr - (token.rewardAppliedInr || 0)}
                </p>
                <p className="font-body text-body-sm">
                  {qualifiesForStamp
                    ? `+1 stamp — ${customerStamps} of 5`
                    : 'Visit counted. Bills of ₹100+ earn a stamp.'}
                </p>
              </div>
            </div>
            <Link
              href="/card"
              className="w-full min-h-tap rounded-md bg-success text-surface font-label text-label inline-flex items-center justify-center gap-xs"
            >
              <Award className="w-4 h-4" />
              <span>View my card</span>
            </Link>
          </div>
        )}

        {isRejected && (
          <div className="rounded-lg bg-danger-tint border border-danger/30 p-md flex flex-col gap-sm">
            <div className="flex items-center gap-sm text-danger">
              <XCircle className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-h2 text-[18px] font-bold">
                  {token.status === 'VOIDED' ? 'Order voided' : 'Token rejected — not paid'}
                </p>
                <p className="font-body text-body-sm">
                  {token.rejectReason || 'Please place a fresh order if you still want food.'}
                </p>
              </div>
            </div>
            <Link
              href="/"
              className="w-full min-h-tap rounded-md bg-surface border border-danger text-danger font-label text-label inline-flex items-center justify-center"
            >
              Order again
            </Link>
          </div>
        )}

        {isExpired && !isApproved && !isRejected && (
          <div className="rounded-lg bg-danger-tint border border-danger/30 p-md flex flex-col gap-xs text-danger">
            <div className="flex items-center gap-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <p className="font-h2 text-[18px] font-bold">This order has expired</p>
            </div>
            <p className="font-body text-body-sm text-ink-2">
              If you already paid, ask the cashier to look up this order.
            </p>
          </div>
        )}

        {token.adjustedNote && (
          <div className="rounded-md bg-action-tint border border-action/20 px-md py-sm flex items-center gap-sm text-action">
            <Info className="w-5 h-5 shrink-0" />
            <span className="font-body text-body-sm font-medium">{token.adjustedNote}</span>
          </div>
        )}

        {/* Order number */}
        <section className="bg-surface border border-hairline rounded-lg p-lg flex flex-col items-center text-center gap-md">
          <div>
            <p className="font-label text-label text-muted uppercase tracking-wider">Your token</p>
            <p className="font-token text-token text-ink tabular-nums mt-xs">
              {token.tokenCode}
            </p>
          </div>

          <p className="font-body text-body-sm text-muted">
            Show this order number at the counter and pay in person.
          </p>
        </section>

        {/* Offline Pay Instruction */}
        {!isApproved && !isRejected && (
          <div className="rounded-md bg-action-tint border border-action/20 p-md text-action">
            <p className="font-body text-body-sm font-medium">
              Pay ₹{token.totalInr} by Cash or Counter UPI at the counter. The cashier will approve it here.
            </p>
          </div>
        )}

        {/* Itemized Breakdown */}
        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-sm">
          <h2 className="font-h2 text-[17px] font-semibold text-ink">Order items</h2>
          <ul className="divide-y divide-hairline">
            {token.items.map((item) => (
              <li key={item.menuItemId} className="py-sm flex items-center justify-between gap-sm">
                <span className="font-body text-body text-ink">
                  {item.name} ×{item.qty}
                </span>
                <span className="font-price text-price text-ink tabular-nums">
                  ₹{item.priceInr * item.qty}
                </span>
              </li>
            ))}
          </ul>
          <div className="border-t border-hairline pt-sm flex items-center justify-between">
            <span className="font-h2 text-h2 text-ink">Total</span>
            <span className="font-h2 text-h2 text-ink tabular-nums">₹{token.totalInr}</span>
          </div>
          <p className="font-body text-body-sm text-muted pt-xs">
            Stamps: {customerStamps} of 5 ·{' '}
            {qualifiesForStamp
              ? 'this order earns 1 more.'
              : 'visits under ₹100 still count.'}
          </p>
        </section>

        <p className="font-body text-[13px] text-muted text-center">
          Refresh this page to check for order updates.
        </p>
      </main>
    </div>
  );
}
