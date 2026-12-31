'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Search } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES } from '@/shared/menu-data';
import { QtyStepper } from '@/frontend/components/ui/QtyStepper';
import { CartBar } from '@/frontend/features/customer/CartBar';
import { MenuItemImage } from '@/frontend/features/customer/MenuItemImage';
import { MenuMessage, MenuSkeleton } from '@/frontend/features/customer/MenuStates';

export default function FullMenuBrowsePage() {
  const { menuItems, menuStatus, cart, addToCart, removeFromCart } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const items = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menuItems.filter(
      (item) =>
        item.isAvailable &&
        (!query || `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(query))
    );
  }, [menuItems, search]);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-surface-2 pb-28">
      <header className="sticky top-0 z-20 flex flex-col gap-xs border-b border-hairline bg-surface px-phone-gutter pb-3 pt-xs">
        <div className="flex items-center gap-xs">
          <Link href="/" aria-label="Back to menu" className="icon-btn -ml-3">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-h2 text-h2 text-ink">Full menu</h1>
          <span className="ml-auto font-body text-caption text-muted">All vegetarian</span>
        </div>
        <label className="field">
          <Search className="h-5 w-5 shrink-0 text-muted" />
          <input
            type="search"
            aria-label="Search the full menu"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search all dishes"
          />
        </label>
      </header>

      <main className="flex flex-1 flex-col gap-md px-phone-gutter py-md">
        {menuStatus === 'loading' && <MenuSkeleton />}
        {menuStatus !== 'loading' && items.length === 0 && (
          <MenuMessage status={menuStatus} query={search.trim()} />
        )}
        {MENU_CATEGORIES.map((category) => {
          const categoryItems = items.filter((item) => item.category === category);
          if (categoryItems.length === 0) return null;
          const isOpen = search.trim() !== '' || !collapsed[category];

          return (
            <section key={category} className="card overflow-hidden">
              <h2>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setCollapsed((previous) => ({ ...previous, [category]: !previous[category] }))}
                  className="flex min-h-14 w-full items-center gap-sm px-md text-left font-h2 text-h3 text-ink hover:bg-surface-2 focus-visible:outline-offset-[-3px]"
                >
                  {category}
                  <span className="font-body text-body-sm font-normal tabular-nums text-muted">
                    {categoryItems.length}
                  </span>
                  <ChevronDown
                    className={`ml-auto h-5 w-5 text-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </h2>
              {isOpen && (
                <ul className="px-md">
                  {categoryItems.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 border-t border-hairline py-sm">
                      <MenuItemImage imageUrl={item.imageUrl} name={item.name} className="h-12 w-12 shrink-0 rounded-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-body text-body-sm font-semibold text-ink">{item.name}</p>
                        <p className="font-price text-body-sm tabular-nums text-ink-2">₹{item.priceInr}</p>
                      </div>
                      <QtyStepper
                        name={item.name}
                        qty={cart[item.id] ?? 0}
                        onAdd={() => addToCart(item.id)}
                        onRemove={() => removeFromCart(item.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </main>

      <CartBar />
    </div>
  );
}
