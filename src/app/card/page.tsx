'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Gift,
  Phone,
  MapPin,
  ExternalLink,
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { SHOP_INFO } from '@/shared/menu-data';

export default function StampCardPage() {
  const { customerStamps, customerVisits, loadToken } = useMurlidhar();
  const [hasOrderSession, setHasOrderSession] = useState(false);
  const [cardLoaded, setCardLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const tokenId = sessionStorage.getItem('toi_last_order_token');
    if (!tokenId) {
      setCardLoaded(true);
      return () => { active = false; };
    }

    void loadToken(tokenId).then((token) => {
      if (!active) return;
      setHasOrderSession(token !== null);
      setCardLoaded(true);
    });
    return () => { active = false; };
  }, [loadToken]);

  const unlocked = customerStamps >= 5;
  const remaining = Math.max(0, 5 - customerStamps);

  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col pb-xl">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-surface border-b border-hairline px-phone-gutter py-sm flex items-center gap-sm">
        <Link
          href="/"
          aria-label="Back to menu"
          className="w-tap h-tap inline-flex items-center justify-center rounded-full text-ink hover:bg-surface-2"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">My Murlidhar card</h1>
      </header>

      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        {!cardLoaded ? (
          <p className="font-body text-body-sm text-muted" role="status">Loading your card…</p>
        ) : !hasOrderSession ? (
          <p className="rounded-md border border-hairline bg-surface p-md font-body text-body-sm text-muted" role="status">
            Place an order on this device to view its verified stamp balance and recent visits.
          </p>
        ) : null}

        {hasOrderSession && (
          <>
        {/* Stamp Strip Card */}
        <section className="bg-surface border border-hairline border-t-[6px] border-t-brand rounded-lg p-lg flex flex-col gap-md">
          <div className="flex items-baseline justify-between">
            <h2 className="font-h1 text-h1 text-ink tabular-nums">
              {customerStamps} of 5 stamps
            </h2>
            {unlocked && (
              <span className="px-sm py-xs rounded-full bg-brand-tint text-brand-strong font-label text-label">
                Reward ready
              </span>
            )}
          </div>

          {/* 5 Circular Slots */}
          <div className="flex items-center justify-between gap-sm py-xs">
            {[1, 2, 3, 4, 5].map((slot) => {
              const filled = slot <= customerStamps;
              return (
                <div
                  key={slot}
                  aria-label={`Stamp ${slot}: ${filled ? 'earned' : 'empty'}`}
                  className={`w-[52px] h-[52px] rounded-full flex items-center justify-center border-2 transition-colors ${
                    filled
                      ? 'bg-brand border-brand text-surface'
                      : 'bg-surface-2 border-hairline text-subtle'
                  }`}
                >
                  {filled ? (
                    <Check className="w-6 h-6 stroke-[2.5]" />
                  ) : (
                    <span className="font-label text-label">{slot}</span>
                  )}
                </div>
              );
            })}
          </div>

          {unlocked ? (
            <div className="rounded-md bg-brand-tint border border-brand p-md flex flex-col gap-sm">
              <div className="flex items-center gap-sm text-brand-strong">
                <Gift className="w-5 h-5 shrink-0" />
                <p className="font-h2 text-[18px] font-bold">₹50 reward ready</p>
              </div>
              <p className="font-body text-body-sm text-ink-2">
                ₹50 off or a free Indori Poha, Samosa, Butter Milk or Lassi up to ₹50 on your next counter order.
              </p>
            </div>
          ) : (
            <p className="font-body text-body-sm text-ink-2">
              {remaining} more paid {remaining === 1 ? 'visit' : 'visits'} of ₹100+ unlock ₹50 off or a free snack (Indori Poha, Samosa, Butter Milk or Lassi up to ₹50).
            </p>
          )}

          {/* Rules Box */}
          <div className="rounded-md bg-surface-2 border border-hairline p-sm font-body text-[13px] text-muted">
            1 stamp per paid bill of ₹100 or more · max 1 stamp every 4 hours · stamps are added when the cashier approves your payment.
          </div>
        </section>

        {/* Recent Visits */}
        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-sm">
          <h2 className="font-h2 text-[17px] font-semibold text-ink">Recent visits</h2>
          <ul className="divide-y divide-hairline">
            {customerVisits.map((v) => (
              <li key={v.id} className="py-sm flex items-center justify-between gap-sm">
                <div>
                  <p className="font-body text-body-sm text-ink font-medium">{v.label}</p>
                  <p className="font-body text-[13px] text-muted">{v.note}</p>
                </div>
                <span className="font-price text-price text-ink tabular-nums">
                  ₹{v.amountInr}
                </span>
              </li>
            ))}
          </ul>
        </section>
          </>
        )}

        {/* Visit Us (Decoupled from Rewards) */}
        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-sm">
          <h2 className="font-h2 text-[17px] font-semibold text-ink">Visit us</h2>
          <a
            href={SHOP_INFO.phoneHref}
            className="w-full min-h-tap rounded-md bg-action text-surface font-label text-label inline-flex items-center justify-center gap-xs"
          >
            <Phone className="w-4 h-4" />
            <span>Call {SHOP_INFO.phone}</span>
          </a>
          <a
            href={SHOP_INFO.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-tap rounded-md bg-surface border border-hairline text-ink font-label text-label inline-flex items-center justify-center gap-xs hover:bg-surface-2"
          >
            <MapPin className="w-4 h-4 text-brand" />
            <span>Find us on Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 text-muted" />
          </a>
          <a
            href={SHOP_INFO.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-body text-[13px] text-muted underline text-center pt-xs"
          >
            Leave a Google review
          </a>
        </section>

      </main>
    </div>
  );
}
