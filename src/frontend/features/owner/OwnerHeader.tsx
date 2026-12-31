'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

const NAV_LINKS = [
  { href: '/owner', label: 'Dashboard' },
  { href: '/owner/closeout', label: 'Closeout' },
  { href: '/owner/menu', label: 'Menu' },
  { href: '/owner/availability', label: 'Availability' },
  { href: '/owner/staff', label: 'Staff' },
];

export function OwnerHeader({ title, detail }: { title: string; detail?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logoutStaff } = useMurlidhar();

  const handleLogout = async () => {
    if (await logoutStaff()) router.replace('/owner-login');
  };

  return (
    <header className="border-b border-hairline bg-surface">
      <div className="mx-auto max-w-7xl px-md sm:px-tablet-gutter">
        <div className="flex items-center gap-xs pt-sm">
          <Link href="/" aria-label="Customer menu" className="icon-btn -ml-3">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-h2 text-h2 text-ink">{title}</h1>
          {detail && <span className="ml-xs hidden truncate font-body sm:inline text-body-sm text-muted">{detail}</span>}
          <div className="ml-auto flex shrink-0 items-center">
            <Link href="/counter" className="btn text-ink-2 hover:bg-surface-2">Counter</Link>
            <button type="button" onClick={handleLogout} aria-label="Sign out" className="icon-btn text-muted">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav aria-label="Owner sections" className="no-scrollbar flex gap-lg overflow-x-auto">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-tap items-center whitespace-nowrap border-b-2 font-label text-label transition-colors duration-150 focus-visible:outline-offset-[-2px] ${
                  active ? 'border-brand text-brand-strong' : 'border-transparent text-ink-2 hover:text-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
