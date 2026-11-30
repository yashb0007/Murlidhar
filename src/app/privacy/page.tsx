'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';

export default function PrivacyPage() {
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, '').length !== 10) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col pb-xl">
      <header className="sticky top-0 z-20 bg-surface border-b border-hairline px-phone-gutter py-sm flex items-center gap-sm">
        <Link
          href="/"
          aria-label="Back to menu"
          className="w-tap h-tap inline-flex items-center justify-center rounded-full text-ink hover:bg-surface-2"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">Privacy &amp; your number</h1>
      </header>

      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-md font-body text-body text-ink-2">
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">What we collect</h2>
            <p>Your mobile number, optional first name for the counter, and the items you order.</p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">Why we collect it</h2>
            <p>
              To create your 30-minute counter token, count your loyalty stamps, and send WhatsApp offers only if you ticked the opt-in box.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">How long we keep it</h2>
            <p>
              Order tokens expire after 30 minutes. Visit and stamp records stay active while you visit Murlidhar, or until you ask us to delete them.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">Stop WhatsApp offers</h2>
            <p>Reply STOP or tap Stop in any WhatsApp message at any time.</p>
          </div>
        </section>

        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-sm">
          <h2 className="font-h2 text-[17px] font-semibold text-ink">Delete my data</h2>
          {submitted ? (
            <div className="rounded-md bg-success-tint border border-success/20 p-md flex items-center gap-sm text-success">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p className="font-body text-body-sm">
                Deletion request received for +91 {phone}. We will remove your record within 48 hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-sm">
              <div className="flex items-center min-h-tap rounded-md bg-surface-2 border border-hairline px-md gap-sm">
                <span className="font-input text-input text-muted">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={phone.length !== 10}
                className="w-full min-h-tap rounded-md bg-action text-surface font-label text-label disabled:opacity-50"
              >
                Request deletion
              </button>
            </form>
          )}
          <p className="font-body text-[13px] text-muted pt-xs">
            Questions? Call {SHOP_INFO.phone}
          </p>
        </section>
      </main>
    </div>
  );
}
