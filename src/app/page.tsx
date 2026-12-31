'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Phone, Search, User } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES, SHOP_INFO } from '@/shared/menu-data';
import { MenuCategory } from '@/shared/types';
import { GlideTabs } from '@/frontend/components/ui/GlideTabs';
import { QtyStepper } from '@/frontend/components/ui/QtyStepper';
import { CartBar } from '@/frontend/features/customer/CartBar';
import { MenuItemImage } from '@/frontend/features/customer/MenuItemImage';
import { MenuMessage, MenuSkeleton } from '@/frontend/features/customer/MenuStates';

type CategoryFilter = 'ALL' | 'UNDER_50' | MenuCategory;

const BREAKFAST_CATEGORY: MenuCategory = "Pune's Favourites";
const FILTERS: { value: CategoryFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'UNDER_50', label: 'Under ₹50' },
  ...MENU_CATEGORIES.map((category) => ({ value: category, label: category })),
];

/** Breakfast runs 07:00–11:30 IST. */
function isBreakfastTime() {
  const [hour, minute] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date())
    .split(':')
    .map(Number);
  const minutes = hour * 60 + minute;
  return minutes >= 7 * 60 && minutes < 11 * 60 + 30;
}

export default function CustomerMenuPage() {
  const { menuItems, menuStatus, cart, addToCart, removeFromCart } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('ALL');
  const [breakfast, setBreakfast] = useState(false);
  const listRef = useRef<HTMLElement>(null);

  // Read the clock after mount: this page is prerendered at build time.
  useEffect(() => setBreakfast(isBreakfastTime()), []);

  const sections = useMemo(() => {
    const query = search.trim().toLowerCase();
    const items = menuItems.filter((item) => {
      if (!item.isAvailable) return false;
      if (query && !`${item.name} ${item.description}`.toLowerCase().includes(query)) return false;
      if (filter === 'UNDER_50') return item.priceInr <= 50;
      return filter === 'ALL' || item.category === filter;
    });
    const categories = breakfast
      ? MENU_CATEGORIES
      : [...MENU_CATEGORIES.filter((category) => category !== BREAKFAST_CATEGORY), BREAKFAST_CATEGORY];
    return categories
      .map((category) => ({ category, items: items.filter((item) => item.category === category) }))
      .filter((section) => section.items.length > 0);
  }, [menuItems, search, filter, breakfast]);

  const changeFilter = (next: CategoryFilter) => {
    setFilter(next);
    // The filter bar is sticky; bring the start of the new list back under it.
    const list = listRef.current;
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView();
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-2 pb-28">
      <header className="bg-brand text-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-sm px-phone-gutter py-sm">
          <div className="min-w-0">
            <h1 className="truncate font-h2 text-h3 font-bold sm:text-h2">{SHOP_INFO.name}</h1>
            <p className="truncate font-body text-caption text-brand-tint">{SHOP_INFO.tagline}</p>
          </div>
          <div className="-mr-sm flex shrink-0">
            <Link href="/account" aria-label="Account and stamps" className="icon-btn text-surface hover:bg-brand-strong focus-visible:outline-surface">
              <User className="h-5 w-5" />
            </Link>
            <a href={SHOP_INFO.phoneHref} aria-label={`Call ${SHOP_INFO.phone}`} className="icon-btn text-surface hover:bg-brand-strong focus-visible:outline-surface">
              <Phone className="h-5 w-5" />
            </a>
          </div>
        </div>
      </header>

      <div className="bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-sm px-phone-gutter pb-xs pt-md">
          <p className="font-body text-body-sm text-ink-2">
            {breakfast ? 'Breakfast till 11:30 AM. ' : 'Thalis and main course are on. '}
            Order here, then pay by cash or UPI at the counter.
          </p>
          <label className="field">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              type="search"
              aria-label="Search the menu"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search poha, kachori, thali"
            />
          </label>
        </div>
      </div>

      <div className="sticky top-0 z-20 border-b border-hairline bg-surface">
        <div className="mx-auto max-w-5xl px-phone-gutter py-sm">
          <GlideTabs label="Menu category" tabs={FILTERS} value={filter} onChange={changeFilter} />
        </div>
      </div>

      <main ref={listRef} className="mx-auto flex w-full max-w-5xl flex-1 scroll-mt-16 flex-col gap-lg px-phone-gutter py-lg">
        {menuStatus === 'loading' ? (
          <MenuSkeleton />
        ) : sections.length === 0 ? (
          <MenuMessage status={menuStatus} query={search.trim()} />
        ) : (
          sections.map((section, sectionIndex) => (
            <section key={section.category} className="flex flex-col gap-sm">
              <h2 className="flex items-baseline gap-sm font-h2 text-h2 text-ink">
                {section.category}
                <span className="font-body text-body-sm font-normal tabular-nums text-muted">
                  {section.items.length}
                </span>
              </h2>
              <div className="card px-md md:grid md:grid-cols-2 md:gap-x-xl">
                {section.items.map((item, itemIndex) => (
                  <article
                    key={item.id}
                    className={`flex items-center justify-between gap-md border-t border-hairline py-md first:border-t-0 md:[&:nth-child(2)]:border-t-0 ${
                      sectionIndex === 0 && itemIndex < 6 ? 'rise-in' : ''
                    }`}
                    style={{ animationDelay: `${itemIndex * 40}ms` }}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-xs">
                      <h3 className="font-body text-body font-semibold text-ink">
                        <span
                          role="img"
                          aria-label="Vegetarian"
                          className="mr-sm inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-success align-[1px]"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-success" />
                        </span>
                        {item.name}
                      </h3>
                      <p className="font-price text-price tabular-nums text-ink">₹{item.priceInr}</p>
                      <p className="font-body text-caption text-muted">{item.description}</p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-sm">
                      <MenuItemImage imageUrl={item.imageUrl} name={item.name} className="h-20 w-28 rounded-sm" />
                      <QtyStepper
                        name={item.name}
                        qty={cart[item.id] ?? 0}
                        onAdd={() => addToCart(item.id)}
                        onRemove={() => removeFromCart(item.id)}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))
        )}

        <footer className="flex flex-wrap items-center justify-center gap-x-lg font-body text-caption text-muted">
          <a href={SHOP_INFO.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-tap items-center hover:text-ink hover:underline">
            Google Maps
          </a>
          {[
            ['/menu/browse', 'Menu as a list'],
            ['/privacy', 'Privacy'],
            ['/image-credits', 'Photo credits'],
            ['/counter', 'Staff'],
            ['/owner', 'Owner'],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-tap items-center hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
        </footer>
      </main>

      <CartBar />
    </div>
  );
}
