'use client';

import Link from 'next/link';
import { ArrowLeft, MapPin, Phone } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';

export default function StampCardPage() {
  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col pb-xl">
      <header className="bg-surface border-b border-hairline px-phone-gutter py-sm flex items-center gap-sm">
        <Link
          href="/"
          aria-label="Back to menu"
          className="w-tap h-tap inline-flex items-center justify-center rounded-full text-ink hover:bg-surface-2"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">Loyalty card</h1>
      </header>

      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        <p className="rounded-md border border-hairline bg-surface p-md font-body text-body-sm text-muted">
          To protect your account, stamp balances and visit history are not shown on an unverified phone number.
          Ask the cashier about loyalty enrollment in person.
        </p>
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
            className="w-full min-h-tap rounded-md bg-surface border border-hairline text-ink font-label text-label inline-flex items-center justify-center gap-xs"
          >
            <MapPin className="w-4 h-4 text-brand" />
            <span>Find us on Google Maps</span>
          </a>
        </section>
      </main>
    </div>
  );
}
