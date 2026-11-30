'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES, SHOP_INFO } from '@/shared/menu-data';
import { MenuCategory } from '@/shared/types';
import { OrderSheet } from '@/frontend/features/customer/OrderSheet';
import { MenuItemImage } from '@/frontend/features/customer/MenuItemImage';

export default function FullMenuBrowsePage() {
  const { menuItems, cart, addToCart, removeFromCart } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);

  const availableItems = useMemo(
    () => menuItems.filter((m) => m.isAvailable),
    [menuItems]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return availableItems;
    return availableItems.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [availableItems, search]);

  const { cartCount, cartTotal } = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const [id, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const item = menuItems.find((m) => m.id === id);
      if (!item) continue;
      count += qty;
      total += qty * item.priceInr;
    }
    return { cartCount: count, cartTotal: total };
  }, [cart, menuItems]);

  const toggleCategory = (cat: MenuCategory) => {
    setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const stampPct = Math.min(100, Math.round((cartTotal / SHOP_INFO.minStampInr) * 100));
  const qualifies = cartTotal >= SHOP_INFO.minStampInr;

  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col relative pb-28">
      {/* Header with Back Arrow & Search */}
      <header className="sticky top-0 z-30 bg-surface border-b border-hairline px-phone-gutter py-sm flex flex-col gap-sm">
        <div className="flex items-center justify-between gap-sm">
          <div className="flex items-center gap-xs min-w-0">
            <Link
              href="/"
              aria-label="Back to storefront"
              className="inline-flex items-center justify-center w-tap h-tap -ml-sm rounded-full text-ink hover:bg-surface-2"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="font-h2 text-h2 text-ink truncate">
              Full Menu · {availableItems.length} items
            </h1>
          </div>
          <span className="font-label text-label text-success shrink-0">100% Pure Veg</span>
        </div>

        <label className="flex items-center min-h-tap rounded-md bg-surface-2 border border-hairline px-md gap-sm focus-within:border-action focus-within:ring-1 focus-within:ring-action">
          <Search className="w-5 h-5 text-muted shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all 57 dishes..."
            className="w-full bg-transparent border-0 p-0 font-input text-input text-ink placeholder:text-subtle focus:outline-none"
          />
        </label>
      </header>

      {/* Collapsible Category Accordions */}
      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-md">
        {MENU_CATEGORIES.map((cat) => {
          const items = filtered.filter((i) => i.category === cat);
          if (items.length === 0) return null;
          const isOpen = search.trim().length > 0 ? true : !collapsed[cat];

          return (
            <section
              key={cat}
              className="bg-surface border border-hairline rounded-lg overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleCategory(cat)}
                className="w-full px-md py-md flex items-center justify-between gap-sm text-left hover:bg-surface-2"
              >
                <span className="font-h2 text-[17px] font-semibold text-ink">
                  {cat} ({items.length})
                </span>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-muted" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-muted" />
                )}
              </button>

              {isOpen && (
                <div className="divide-y divide-hairline border-t border-hairline px-md">
                  {items.map((item) => {
                    const qty = cart[item.id] || 0;
                    return (
                      <div
                        key={item.id}
                        className="py-sm flex items-center justify-between gap-sm"
                      >
                        <MenuItemImage
                          imageUrl={item.imageUrl}
                          name={item.name}
                          className="h-12 w-12 shrink-0 rounded-md border border-hairline"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-body text-body text-ink font-semibold truncate">
                            {item.name}
                          </p>
                          <p className="font-price text-price text-ink tabular-nums">
                            ₹{item.priceInr}
                          </p>
                        </div>

                        {qty > 0 ? (
                          <div className="inline-flex items-center border border-brand rounded-md bg-surface overflow-hidden shrink-0">
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              aria-label={`Decrease ${item.name}`}
                              className="w-9 h-10 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-6 text-center font-price text-price text-brand-strong tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => addToCart(item.id)}
                              aria-label={`Increase ${item.name}`}
                              className="w-9 h-10 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(item.id)}
                            className="h-10 px-md rounded-md border border-hairline bg-surface text-brand-strong font-label text-label hover:bg-brand-tint shrink-0"
                          >
                            ADD
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
        <div className="py-sm text-center">
          <Link href="/image-credits" className="font-label text-[12px] text-muted underline">
            Image credits and licenses
          </Link>
        </div>
      </main>

      {/* Sticky Bottom Cart Bar */}
      {cartCount > 0 && (
        <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface border-t border-hairline px-phone-gutter py-sm">
          <div className="flex items-center justify-between gap-md">
            <div className="flex-1 min-w-0">
              <span className="font-price text-price text-ink tabular-nums">
                {cartCount} {cartCount === 1 ? 'item' : 'items'} · ₹{cartTotal}
              </span>
              <div className="w-full h-1.5 bg-surface-2 rounded-full overflow-hidden my-xs border border-hairline">
                <div
                  className="h-full bg-brand rounded-full"
                  style={{ width: `${stampPct}%` }}
                />
              </div>
              <div className="flex items-center gap-xs">
                {qualifies ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                    <span className="font-label text-label text-brand-strong">
                      Qualifies for +1 stamp
                    </span>
                  </>
                ) : (
                  <span className="font-label text-label text-muted">
                    Add ₹{SHOP_INFO.minStampInr - cartTotal} more to earn a stamp
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOrderSheetOpen(true)}
              className="inline-flex items-center justify-center min-h-tap px-md py-sm rounded-md bg-action text-surface font-label text-label shrink-0"
            >
              View order
            </button>
          </div>
        </footer>
      )}

      <OrderSheet open={orderSheetOpen} onClose={() => setOrderSheetOpen(false)} />
    </div>
  );
}
