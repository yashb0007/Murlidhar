import Link from 'next/link';
import { ArrowLeft, Phone } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col pb-xl">
      <header className="sticky top-0 z-20 bg-surface border-b border-hairline px-xs py-xs flex items-center gap-xs">
        <Link
          href="/"
          aria-label="Back to menu"
          className="icon-btn"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">Privacy &amp; your number</h1>
      </header>

      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        <section className="card p-lg flex flex-col gap-lg font-body text-body text-ink-2">
          <div>
            <h2 className="font-h2 text-h3 text-ink mb-xs">What we collect</h2>
            <p>Orders store the items, order number and the phone number you give. If you create an account, we also keep your name, your approved orders and your stamps.</p>
          </div>
          <div>
            <h2 className="font-h2 text-h3 text-ink mb-xs">Why we collect it</h2>
            <p>
              To create your 30-minute order, help the counter find it, limit spam orders, and give you stamps. Signing in needs only your name and number, so your account shows only how many orders and stamps you have. We do not send WhatsApp offers unless you opt in, and opt-in is not currently available.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-h3 text-ink mb-xs">How long we keep it</h2>
            <p>
              Tokens expire after 30 minutes, but the order and its phone number remain in the shop database, as do visit and stamp records. Call us and we will delete your account, number and stamps. Past bills stay without your number.
            </p>
          </div>
          <div>
            <h2 className="font-h2 text-h3 text-ink mb-xs">Stop WhatsApp offers</h2>
            <p>Reply STOP or tap Stop in any WhatsApp message at any time.</p>
          </div>
        </section>

        <section className="card p-lg flex flex-col gap-sm">
          <h2 className="font-h2 text-h3 text-ink">Delete my data</h2>
          <a
            href={SHOP_INFO.phoneHref}
            className="btn btn-secondary w-full"
          >
            <Phone className="w-4 h-4" />
            <span>Call to request deletion</span>
          </a>
          <p className="font-body text-caption text-muted pt-xs">
            Questions? Call {SHOP_INFO.phone}
          </p>
        </section>
      </main>
    </div>
  );
}
