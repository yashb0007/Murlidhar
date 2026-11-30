'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Phone,
  Search,
  CheckCircle2,
  Award,
  Clock,
  Minus,
  Plus,
  UtensilsCrossed,
  Store,
  BarChart3,
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES, SHOP_INFO } from '@/shared/menu-data';
import { MenuCategory } from '@/shared/types';
import { OrderSheet } from '@/frontend/features/customer/OrderSheet';
import { MenuItemImage } from '@/frontend/features/customer/MenuItemImage';

export default function CustomerMenuPage() {
  const { menuItems, cart, addToCart, removeFromCart, customerStamps } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'ALL' | 'UNDER_50' | MenuCategory>('ALL');
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);

  // Time-of-day awareness (07:00 - 11:30 IST = Breakfast)
  const isBreakfastHours = useMemo(() => {
    const hour = new Date().getHours();
    const minute = new Date().getMinutes();
    const mins = hour * 60 + minute;
    return mins >= 7 * 60 && mins < 11 * 60 + 30;
  }, []);

  const availableItems = useMemo(
    () => menuItems.filter((item) => item.isAvailable),
    [menuItems]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableItems.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      if (activeCategory === 'UNDER_50') return item.priceInr <= 50;
      if (activeCategory !== 'ALL') return item.category === activeCategory;
      return true;
    });
  }, [availableItems, search, activeCategory]);

  // Group filtered items by category, prioritizing Breakfast during breakfast hours
  const orderedCategories = useMemo(() => {
    if (isBreakfastHours) return MENU_CATEGORIES;
    return [
      'Thalis & Platters',
      'Rice & Combos',
      'Dal Specials',
      'Veg Specials',
      'Punjabi & Breads',
      'Desserts & Drinks',
      "Pune's Favourites",
    ] as MenuCategory[];
  }, [isBreakfastHours]);

  const groupedSections = useMemo(() => {
    return orderedCategories
      .map((cat) => ({
        category: cat,
        items: filteredItems.filter((i) => i.category === cat),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [orderedCategories, filteredItems]);

  // Cart totals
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

  const stampPct = Math.min(100, Math.round((cartTotal / SHOP_INFO.minStampInr) * 100));
  const qualifiesForStamp = cartTotal >= SHOP_INFO.minStampInr;
  const gapToStamp = Math.max(0, SHOP_INFO.minStampInr - cartTotal);

  return (
    <div className="min-h-screen max-w-md mx-auto bg-surface-2 flex flex-col relative pb-36">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-brand text-surface px-phone-gutter py-sm flex items-center justify-between gap-sm">
        <div className="flex items-center gap-sm min-w-0">
          <div className="w-10 h-10 rounded-md bg-brand-strong text-surface flex items-center justify-center shrink-0 border border-surface/20">
            <span className="font-h2 text-h2">M</span>
          </div>
          <div className="min-w-0">
            <h1 className="font-h2 text-[18px] font-bold leading-tight truncate">
              {SHOP_INFO.name}
            </h1>
            <p className="font-label text-[13px] text-brand-tint truncate">
              {SHOP_INFO.tagline}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-xs shrink-0">
          <Link
            href="/card"
            aria-label={`My stamp card: ${customerStamps} of 5 stamps`}
            className="inline-flex items-center gap-xs min-h-tap px-sm rounded-full bg-surface text-brand-strong font-label text-label"
          >
            <Award className="w-4 h-4" />
            <span>{customerStamps}/5</span>
          </Link>
          <a
            href={SHOP_INFO.phoneHref}
            aria-label={`Call ${SHOP_INFO.phone}`}
            className="inline-flex items-center justify-center w-tap h-tap rounded-full bg-brand-strong text-surface hover:opacity-90"
          >
            <Phone className="w-5 h-5" />
          </a>
        </div>
      </header>

      {/* Time-of-day Banner + Role Switcher Bar for easy testing */}
      <section className="bg-surface px-phone-gutter py-md border-b border-hairline flex flex-col gap-sm">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-md bg-brand-tint text-brand-strong font-label text-label">
            <Clock className="w-4 h-4" />
            <span>
              {isBreakfastHours
                ? 'Breakfast is on — Poha, Samosa & Kachori (7:00–11:30 AM)'
                : 'Thalis & main course are on · Breakfast still available'}
            </span>
          </span>
        </div>

        <div className="flex items-center justify-between gap-sm">
          <p className="font-body text-body-sm text-muted">
            Counter pickup in Pune · Pay Cash or Counter UPI · 30-min token
          </p>
        </div>

        {/* Staff and owner shortcuts */}
        <div className="flex items-center gap-xs pt-xs overflow-x-auto no-scrollbar">
          <Link
            href="/counter"
            className="inline-flex items-center gap-xs px-sm py-1 rounded-full bg-surface-2 border border-hairline text-ink-2 font-label text-[12px] whitespace-nowrap hover:bg-hairline"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Counter Console</span>
          </Link>
          <Link
            href="/owner"
            className="inline-flex items-center gap-xs px-sm py-1 rounded-full bg-surface-2 border border-hairline text-ink-2 font-label text-[12px] whitespace-nowrap hover:bg-hairline"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Owner Dashboard</span>
          </Link>
        </div>

        {/* Search Input */}
        <label className="flex items-center min-h-tap rounded-md bg-surface-2 border border-hairline px-md gap-sm focus-within:border-action focus-within:ring-1 focus-within:ring-action mt-xs">
          <Search className="w-5 h-5 text-muted shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Poha, Kachori, Thali..."
            className="w-full bg-transparent border-0 p-0 font-input text-input text-ink placeholder:text-subtle focus:ring-0 focus:outline-none"
          />
        </label>

        {/* Horizontally scrollable Category Pills */}
        <div className="flex items-center gap-sm overflow-x-auto no-scrollbar pt-xs">
          <button
            type="button"
            onClick={() => setActiveCategory('ALL')}
            className={`inline-flex items-center h-10 px-md rounded-full font-label text-label whitespace-nowrap transition-colors ${
              activeCategory === 'ALL'
                ? 'bg-brand text-surface'
                : 'bg-surface-2 text-ink-2 border border-hairline'
            }`}
          >
            All ({availableItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('UNDER_50')}
            className={`inline-flex items-center h-10 px-md rounded-full font-label text-label whitespace-nowrap transition-colors ${
              activeCategory === 'UNDER_50'
                ? 'bg-brand text-surface'
                : 'bg-surface-2 text-ink-2 border border-hairline'
            }`}
          >
            Under ₹50
          </button>
          {MENU_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`inline-flex items-center h-10 px-md rounded-full font-label text-label whitespace-nowrap transition-colors ${
                activeCategory === cat
                  ? 'bg-brand text-surface'
                  : 'bg-surface-2 text-ink-2 border border-hairline'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Menu Sections */}
      <main className="flex-1 px-phone-gutter py-md flex flex-col gap-lg">
        {groupedSections.length === 0 ? (
          <div className="bg-surface border border-hairline rounded-lg p-lg text-center">
            <p className="font-body text-body text-muted">
              No dishes match &ldquo;{search}&rdquo;.
            </p>
          </div>
        ) : (
          groupedSections.map((section) => (
            <section key={section.category} className="flex flex-col gap-sm">
              <div className="flex items-baseline justify-between">
                <h2 className="font-h2 text-h2 text-ink">
                  {section.category} ({section.items.length})
                </h2>
                <span className="font-label text-label text-muted">
                  {section.category === "Pune's Favourites" ? 'Breakfast' : 'Menu'}
                </span>
              </div>
              <div className="flex flex-col divide-y divide-hairline bg-surface border border-hairline rounded-lg px-md">
                {section.items.map((item) => {
                  const qty = cart[item.id] || 0;
                  return (
                    <article
                      key={item.id}
                      className="py-md flex items-center justify-between gap-md"
                    >
                      <div className="flex-1 min-w-0 flex flex-col gap-xs">
                        {/* Pure Veg indicator */}
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-success inline-flex items-center justify-center"
                          aria-label="Pure Veg"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-success" />
                        </span>
                        <h3 className="font-body text-body text-ink font-semibold">
                          {item.name}
                        </h3>
                        <p className="font-price text-price text-ink tabular-nums">
                          ₹{item.priceInr}
                        </p>
                        <p className="font-body text-body-sm text-muted">
                          {item.description}
                        </p>
                      </div>

                      {/* Menu photo + 48px tap stepper */}
                      <div className="w-24 shrink-0 flex flex-col items-center">
                        <MenuItemImage
                          imageUrl={item.imageUrl}
                          name={item.name}
                          className="mb-xs h-16 w-20 rounded-md border border-hairline"
                        />
                        {qty > 0 ? (
                          <div className="inline-flex items-center bg-surface border border-brand rounded-md overflow-hidden">
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              aria-label={`Decrease ${item.name}`}
                              className="w-8 h-12 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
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
                              className="w-8 h-12 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(item.id)}
                            className="w-24 h-12 px-md bg-surface text-brand-strong border border-hairline rounded-md font-label text-label hover:bg-brand-tint"
                          >
                            ADD
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
        <div className="py-sm text-center">
          <Link href="/image-credits" className="font-label text-[12px] text-muted underline">
            Image credits and licenses
          </Link>
        </div>
      </main>

      {/* Floating "Full menu (57)" Browse Pill */}
      <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-md px-phone-gutter flex justify-end pointer-events-none z-20">
        <Link
          href="/menu/browse"
          className="pointer-events-auto inline-flex items-center gap-xs min-h-tap px-md rounded-full bg-ink text-surface font-label text-label shadow-sm hover:opacity-95"
        >
          <UtensilsCrossed className="w-4 h-4" />
          <span>Full menu ({availableItems.length})</span>
        </Link>
      </div>

      {/* Sticky Bottom Cart Bar */}
      {cartCount > 0 ? (
        <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface border-t border-hairline px-phone-gutter py-sm">
          <div className="flex items-center justify-between gap-md">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-price text-price text-ink tabular-nums">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'} · ₹{cartTotal}
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-2 rounded-full overflow-hidden my-xs border border-hairline">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-state-change"
                  style={{ width: `${stampPct}%` }}
                />
              </div>
              <div className="flex items-center gap-xs">
                {qualifiesForStamp ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                    <span className="font-label text-label text-brand-strong">
                      Qualifies for +1 stamp
                    </span>
                  </>
                ) : (
                  <div className="flex items-center gap-sm flex-wrap">
                    <span className="font-label text-label text-muted">
                      Add ₹{gapToStamp} more to earn a stamp
                    </span>
                    {gapToStamp <= 50 && (
                      <button
                        type="button"
                        onClick={() => addToCart(gapToStamp <= 30 ? 'butter-milk' : 'lassi')}
                        className="px-sm py-0.5 rounded-full bg-brand-tint text-brand-strong border border-brand/30 font-label text-[12px]"
                      >
                        + {gapToStamp <= 30 ? 'Butter Milk ₹30' : 'Lassi ₹50'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOrderSheetOpen(true)}
              className="inline-flex items-center justify-center min-h-tap px-md py-sm rounded-md bg-action text-surface font-label text-label shrink-0 hover:opacity-95"
            >
              View order
            </button>
          </div>
        </footer>
      ) : (
        <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface border-t border-hairline px-phone-gutter py-md flex items-center justify-center gap-sm text-muted">
          <UtensilsCrossed className="w-4 h-4" />
          <span className="font-body text-body-sm">Pick something to start your order</span>
        </footer>
      )}

      {/* C2 Order Sheet Drawer */}
      <OrderSheet open={orderSheetOpen} onClose={() => setOrderSheetOpen(false)} />
    </div>
  );
}
