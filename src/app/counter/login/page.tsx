'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PinEntry } from '@/frontend/features/counter/PinEntry';
import { SHOP_INFO } from '@/shared/menu-data';

export default function StaffLoginPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <header className="flex items-center gap-xs border-b border-hairline bg-surface px-xs py-xs">
        <Link href="/counter" aria-label="Back to counter" className="icon-btn">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <p className="font-h2 text-h3 text-ink">{SHOP_INFO.name}</p>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-lg px-phone-gutter py-lg sm:justify-center">
        <div className="text-center">
          <h1 className="font-h1 text-h1 text-ink">Who&apos;s on the counter?</h1>
          <p className="mt-sm font-body text-body text-muted">Your PIN puts your name on every approval.</p>
        </div>
        <PinEntry onSuccess={(staff) => router.push(staff?.role === 'OWNER' ? '/owner' : '/counter')} />
      </main>
    </div>
  );
}
