'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { OrderItem, OrderToken } from '@/shared/types';

interface AdjustItemsSheetProps {
  token: OrderToken | null;
  onClose: () => void;
  onSaved: (tokenCode: string, newTotal: number) => void;
}

const QUICK_ADDONS = ['butter-milk', 'lassi', 'jalebi-100g', 'samosa'];

export function AdjustItemsSheet({ token, onClose, onSaved }: AdjustItemsSheetProps) {
  const { menuItems, adjustTokenItems } = useMurlidhar();
  const [items, setItems] = useState<OrderItem[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (token) {
      setItems(token.items.map((i) => ({ ...i })));
      setSearch('');
    }
  }, [token]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return menuItems
      .filter((m) => m.isAvailable && m.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [menuItems, search]);

  if (!token) return null;

  const newTotal = items.reduce((sum, i) => sum + i.priceInr * i.qty, 0);

  const changeQty = (menuItemId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.menuItemId === menuItemId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const addMenuItem = (menuItemId: string) => {
    const menu = menuItems.find((m) => m.id === menuItemId);
    if (!menu) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === menuItemId);
      if (existing) {
        return prev.map((i) =>
          i.menuItemId === menuItemId ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          menuItemId: menu.id,
          name: menu.name,
          priceInr: menu.priceInr,
          qty: 1,
        },
      ];
    });
  };

  const handleSave = () => {
    if (items.length === 0) return;
    adjustTokenItems(token.id, items);
    onSaved(token.tokenCode, newTotal);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/40 flex justify-end"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-surface h-full border-l border-hairline flex flex-col">
        <header className="px-lg py-md border-b border-hairline flex items-center justify-between">
          <div>
            <h2 className="font-h2 text-h2 text-ink">Adjust {token.tokenCode}</h2>
            <p className="font-body text-body-sm text-muted">
              Prices come only from the live menu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close adjust sheet"
            className="w-tap h-tap rounded-full inline-flex items-center justify-center hover:bg-surface-2"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-lg py-md flex flex-col gap-md">
          {/* Current items */}
          <ul className="divide-y divide-hairline">
            {items.map((item) => (
              <li key={item.menuItemId} className="py-sm flex items-center justify-between gap-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-body text-body text-ink font-semibold truncate">
                    {item.name}
                  </p>
                  <p className="font-price text-body-sm text-muted tabular-nums">
                    ₹{item.priceInr} × {item.qty} = ₹{item.priceInr * item.qty}
                  </p>
                </div>
                <div className="inline-flex items-center border border-hairline rounded-md overflow-hidden">
                  <button
                    type="button"
                    onClick={() => changeQty(item.menuItemId, -1)}
                    aria-label={`Decrease ${item.name}`}
                    className="w-11 h-11 inline-flex items-center justify-center text-ink hover:bg-surface-2"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-price text-price tabular-nums">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => changeQty(item.menuItemId, 1)}
                    aria-label={`Increase ${item.name}`}
                    className="w-11 h-11 inline-flex items-center justify-center text-ink hover:bg-surface-2"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Search add item */}
          <div className="flex flex-col gap-sm pt-xs">
            <label className="flex items-center min-h-tap rounded-md bg-surface-2 border border-hairline px-md gap-sm">
              <Search className="w-5 h-5 text-muted" />
              <input
                type="search"
                placeholder="Add item..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none"
              />
            </label>

            {searchResults.length > 0 && (
              <div className="border border-hairline rounded-md divide-y divide-hairline bg-surface">
                {searchResults.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      addMenuItem(m.id);
                      setSearch('');
                    }}
                    className="w-full px-md py-sm flex items-center justify-between text-left hover:bg-surface-2"
                  >
                    <span className="font-body text-body-sm text-ink">{m.name}</span>
                    <span className="font-price text-body-sm text-action tabular-nums">
                      + ₹{m.priceInr}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Quick chips */}
            <div className="flex flex-wrap gap-xs">
              {QUICK_ADDONS.map((id) => {
                const m = menuItems.find((x) => x.id === id);
                if (!m) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => addMenuItem(m.id)}
                    className="px-md py-2 rounded-full bg-surface-2 border border-hairline font-label text-label text-ink hover:bg-brand-tint hover:border-brand"
                  >
                    + {m.name} ₹{m.priceInr}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="px-lg py-md border-t border-hairline bg-surface-2 flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-muted">Updated total</span>
            <span className="font-h2 text-h2 text-ink tabular-nums">
              Was ₹{token.totalInr} → Now ₹{newTotal}
            </span>
          </div>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleSave}
            className="w-full h-14 rounded-md bg-action text-surface font-h2 text-h2 disabled:opacity-50"
          >
            Save changes
          </button>
          <p className="font-body text-[12px] text-muted text-center">
            The customer&apos;s screen updates. Lowering a bill is flagged in the closeout.
          </p>
        </footer>
      </div>
    </div>
  );
}
