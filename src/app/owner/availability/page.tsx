'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { GlideTabs } from '@/frontend/components/ui/GlideTabs';
import { Switch } from '@/frontend/components/ui/Switch';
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
    <div className="flex min-h-screen flex-col bg-surface-2">
      <OwnerHeader title="Availability" />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-lg px-md py-lg sm:px-tablet-gutter">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <GlideTabs
            label="Show dishes"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'ALL', label: 'All', count: menuItems.length },
              { value: 'ON', label: 'On menu', count: onCount },
              { value: 'OFF', label: 'Hidden', count: offCount },
            ]}
          />
          <label className="field sm:w-72">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              type="search"
              aria-label="Search dishes"
              placeholder="Search dishes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        <p className="font-body text-body-sm text-muted">
          Switching a dish off hides it from customers straight away. Orders already waiting keep it.
        </p>

        {filtered.length === 0 && (
          <p key={filter} className="card rise-in p-lg text-center font-body text-body text-muted">
            {search.trim() ? 'No dishes match.' : filter === 'OFF' ? 'Nothing is hidden. Every dish is on the menu.' : 'No dishes to show.'}
          </p>
        )}

        {MENU_CATEGORIES.map((cat) => {
          const items = filtered.filter((i) => i.category === cat);
          if (items.length === 0) return null;
          return (
            <section key={cat} className="card px-md pt-md sm:px-lg">
              <h2 className="flex items-baseline gap-sm pb-sm font-h2 text-h3 text-ink">
                {cat}
                <span className="font-body text-body-sm font-normal tabular-nums text-muted">{items.length}</span>
              </h2>
              <ul className="grid sm:grid-cols-2 sm:gap-x-xl lg:grid-cols-3">
                {items.map((item) => (
                  <li key={item.id} className="flex min-h-14 items-center justify-between gap-md border-t border-hairline py-sm">
                    <span className="min-w-0">
                      <span className={`block font-body text-body-sm font-semibold ${item.isAvailable ? 'text-ink' : 'text-muted'}`}>
                        {item.name}
                      </span>
                      {!item.isAvailable && <span className="font-body text-caption text-danger">Hidden</span>}
                    </span>
                    <Switch
                      checked={item.isAvailable}
                      label={`${item.name} on menu`}
                      onToggle={() => void toggleMenuItemAvailability(item.id)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>
    </div>
  );
}
