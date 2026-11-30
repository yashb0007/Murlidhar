'use client';

import Link from 'next/link';
import { ArrowLeft, Phone } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';

export default function PrivacyPage() {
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
            <p>Online orders store the items and token details. The phone number entered for an online order is used for rate limiting and is not saved to a customer profile.</p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">Why we collect it</h2>
            <p>
              To create your 30-minute counter token. Loyalty records are created only during in-person cashier orders; online phone verification and WhatsApp opt-in are not currently available.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">How long we keep it</h2>
            <p>
              Tokens expire after 30 minutes. Counter-created visit and stamp records remain in the shop database for business operations.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-[17px] font-semibold text-ink mb-xs">Stop WhatsApp offers</h2>
            <p>Reply STOP or tap Stop in any WhatsApp message at any time.</p>
          </div>
        </section>

        <section className="bg-surface border border-hairline rounded-lg p-md flex flex-col gap-sm">
          <h2 className="font-h2 text-[17px] font-semibold text-ink">Delete my data</h2>
          <a
            href={SHOP_INFO.phoneHref}
            className="w-full min-h-tap rounded-md bg-action text-surface font-label text-label inline-flex items-center justify-center gap-xs"
          >
            <Phone className="w-4 h-4" />
            <span>Call to request deletion</span>
          </a>
          <p className="font-body text-[13px] text-muted pt-xs">
            Questions? Call {SHOP_INFO.phone}
          </p>
        </section>
      </main>
    </div>
  );
}
