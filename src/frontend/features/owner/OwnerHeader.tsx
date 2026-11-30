'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, LogOut } from 'lucide-react';
import { SHOP_INFO } from '@/shared/menu-data';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

const NAV_LINKS = [
  { href: '/owner', label: 'Dashboard' },
  { href: '/owner/closeout', label: 'Closeout' },
  { href: '/owner/menu', label: 'Menu' },
  { href: '/owner/availability', label: 'Availability' },
  { href: '/owner/staff', label: 'Staff' },
];

export function OwnerHeader({ title }: { title: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logoutStaff } = useMurlidhar();

  const handleLogout = async () => {
    if (await logoutStaff()) router.replace('/owner-login');
  };

  return (
    <header className="bg-surface border-b border-hairline px-tablet-gutter py-sm">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-sm">
          <Link
            href="/"
            aria-label="Back to Customer Menu"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center border border-hairline hover:bg-surface-2"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-h2 text-h2 text-ink">{title}</h1>
            <p className="font-label text-[12px] text-muted">{SHOP_INFO.name}</p>
          </div>
        </div>

        <nav aria-label="Owner sections" className="flex items-center gap-xs overflow-x-auto">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`min-h-tap px-md rounded-md inline-flex items-center font-label text-label whitespace-nowrap ${
                  active
                    ? 'bg-brand text-surface'
                    : 'bg-surface-2 text-ink-2 border border-hairline hover:bg-hairline'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/counter"
            className="min-h-tap px-md rounded-md inline-flex items-center font-label text-label bg-action-tint text-action whitespace-nowrap"
          >
            Counter
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-tap px-md rounded-md inline-flex items-center gap-xs font-label text-label border border-hairline text-muted whitespace-nowrap hover:bg-surface-2"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
