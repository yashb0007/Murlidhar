import Link from 'next/link';
import { ArrowLeft, MapPin, Phone } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';

export default function StampCardPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-surface-2 pb-xl">
      <header className="flex items-center gap-xs border-b border-hairline bg-surface px-xs py-xs">
        <Link href="/" aria-label="Back to menu" className="icon-btn">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-h2 text-h2 text-ink">Loyalty card</h1>
      </header>

      <main className="flex flex-1 flex-col gap-md px-phone-gutter py-md">
        <section className="card flex flex-col gap-md p-lg">
          <div>
            <h2 className="font-h1 text-h1 text-ink">5 stamps, up to ₹50 off</h2>
            <p className="mt-sm font-body text-body text-ink-2">
              Confirm your mobile number with the cashier when you pay. Bills of ₹100 or more can earn a stamp.
            </p>
          </div>
          <p className="border-t border-hairline pt-md font-body text-body-sm text-muted">
            Your stamp count is not shown online, to keep it private. Ask the cashier at the counter.
          </p>
        </section>
        <section className="flex flex-col gap-sm">
          <a href={SHOP_INFO.phoneHref} className="btn btn-primary w-full">
            <Phone className="h-4 w-4" />
            Call {SHOP_INFO.phone}
          </a>
          <a href={SHOP_INFO.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full">
            <MapPin className="h-4 w-4" />
            Find us on Google Maps
          </a>
        </section>
      </main>
    </div>
  );
}
