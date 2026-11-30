'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, EyeOff, Info, Search } from 'lucide-react';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES } from '@/shared/menu-data';

type AvailFilter = 'ALL' | 'ON' | 'OFF';

export default function ItemAvailabilityPage() {
  const { menuItems, toggleMenuItemAvailability } = useMurlidhar();
  const [filter, setFilter] = useState<AvailFilter>('ALL');
  const [search, setSearch] = useState('');

  const onCount = useMemo(
    () => menuItems.filter((m) => m.isAvailable).length,
    [menuItems]
  );
  const offCount = menuItems.length - onCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((m) => {
      if (filter === 'ON' && !m.isAvailable) return false;
      if (filter === 'OFF' && m.isAvailable) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuItems, filter, search]);

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col pb-xl">
      <OwnerHeader title="Item availability" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-tablet-gutter py-lg flex flex-col gap-lg">
        {/* Live Counts */}
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div>
            <h2 className="font-h1 text-h1 text-ink">Item availability</h2>
            <p className="font-body text-body text-muted">
              Control which dishes customers can see and order right now.
            </p>
          </div>

          <div className="flex items-center gap-sm">
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-success-tint text-success font-label text-label tabular-nums">
              <CheckCircle2 className="w-4 h-4" />
              <span>On menu: {onCount}</span>
            </span>
            <span className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-danger-tint text-danger font-label text-label tabular-nums">
              <EyeOff className="w-4 h-4" />
              <span>Hidden: {offCount}</span>
            </span>
          </div>
        </div>

        {/* Behavior Notice */}
        <div className="bg-action-tint text-action border border-hairline rounded-md px-md py-sm flex items-center gap-sm">
          <Info className="w-5 h-5 shrink-0" />
          <p className="font-body text-body-sm">
            Switching an item off hides it from the customer menu immediately. Existing waiting tokens with that item stay valid.
          </p>
        </div>

        {/* Filter + Search */}
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={`min-h-tap px-md rounded-full font-label text-label ${
                filter === 'ALL'
                  ? 'bg-brand text-surface'
                  : 'bg-surface border border-hairline text-ink-2'
              }`}
            >
              All ({menuItems.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('ON')}
              className={`min-h-tap px-md rounded-full font-label text-label ${
                filter === 'ON'
                  ? 'bg-brand text-surface'
                  : 'bg-surface border border-hairline text-ink-2'
              }`}
            >
              On menu ({onCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('OFF')}
              className={`min-h-tap px-md rounded-full font-label text-label ${
                filter === 'OFF'
                  ? 'bg-brand text-surface'
                  : 'bg-surface border border-hairline text-ink-2'
              }`}
            >
              Hidden ({offCount})
            </button>
          </div>

          <label className="flex items-center min-h-tap rounded-md bg-surface border border-hairline px-md gap-sm w-full sm:w-72">
            <Search className="w-5 h-5 text-muted" />
            <input
              type="search"
              placeholder="Filter dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none"
            />
          </label>
        </div>

        {/* Grouped Availability Grid */}
        <div className="flex flex-col gap-lg">
          {MENU_CATEGORIES.map((cat) => {
            const items = filtered.filter((i) => i.category === cat);
            if (items.length === 0) return null;
            return (
              <section key={cat} className="flex flex-col gap-sm">
                <h3 className="font-h2 text-h2 text-ink">
                  {cat} ({items.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-sm">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`bg-surface border rounded-lg p-md flex items-center justify-between gap-md ${
                        item.isAvailable ? 'border-hairline' : 'border-danger/30 bg-danger-tint/30'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-body text-body font-semibold text-ink truncate">
                          {item.name}
                        </p>
                        <p className="font-price text-body-sm text-muted tabular-nums">
                          ₹{item.priceInr} · {item.isAvailable ? 'On menu' : 'Hidden'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.isAvailable}
                        aria-label={`Toggle ${item.name} availability`}
                        onClick={() => toggleMenuItemAvailability(item.id)}
                        className={`w-12 h-7 rounded-full transition-colors p-1 inline-flex items-center shrink-0 ${
                          item.isAvailable
                            ? 'bg-success justify-end'
                            : 'bg-hairline justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-surface shadow-sm" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
