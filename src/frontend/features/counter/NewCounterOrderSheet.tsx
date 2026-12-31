'use client';

import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingCart, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { MENU_CATEGORIES } from '@/shared/menu-data';
import { MenuCategory, OrderItem, PaymentMode } from '@/shared/types';

interface NewCounterOrderSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tokenCode: string, mode: PaymentMode, paid: number, reward: number) => void;
}

type CategoryFilter = MenuCategory | 'ALL';

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  "Pune's Favourites": 'Snacks',
  'Thalis & Platters': 'Thalis',
  'Rice & Comfort Combos': 'Rice',
  'Desserts & Beverages': 'Drinks & sweets',
  'Dal Specials': 'Dal',
  'Veg Specials': 'Veg',
  'Punjabi Specials': 'Punjabi',
  'Indian Breads': 'Breads',
};

export function NewCounterOrderSheet({
  open,
  onClose,
  onCreated,
}: NewCounterOrderSheetProps) {
  const { menuItems, createWalkInOrder, quoteWalkInReward } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>(MENU_CATEGORIES[0] ?? 'ALL');
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [phone, setPhone] = useState('');
  const [reward, setReward] = useState<{ stampBalance: number; rewardCapInr: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (!item.isAvailable) return false;
      if (q) return item.name.toLowerCase().includes(q);
      return category === 'ALL' || item.category === category;
    });
  }, [category, menuItems, search]);

  if (!open) return null;

  const orderItems: OrderItem[] = Object.entries(selected)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = menuItems.find((candidate) => candidate.id === id);
      return item
        ? { menuItemId: item.id, name: item.name, priceInr: item.priceInr, qty }
        : null;
    })
    .filter((item): item is OrderItem => item !== null);

  const total = orderItems.reduce((sum, item) => sum + item.priceInr * item.qty, 0);
  const discount = reward ? Math.min(reward.rewardCapInr, total) : 0;
  const itemCount = orderItems.reduce((sum, item) => sum + item.qty, 0);

  const addOne = (id: string) =>
    setSelected((previous) => ({ ...previous, [id]: (previous[id] || 0) + 1 }));

  const removeOne = (id: string) =>
    setSelected((previous) => {
      const current = previous[id] || 0;
      const next = { ...previous };
      if (current <= 1) delete next[id];
      else next[id] = current - 1;
      return next;
    });

  const handleApprove = async (mode: PaymentMode) => {
    if (orderItems.length === 0 || busy) return;
    setBusy(true);
    try {
      const token = await createWalkInOrder(orderItems, mode, phone, reward !== null);
      if (!token) return;
      const applied = token.rewardAppliedInr ?? 0;
      onCreated(token.tokenCode, mode, token.totalInr - applied, applied);
      setSelected({});
      setPhone('');
      setReward(null);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const checkReward = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setReward(await quoteWalkInReward(phone));
    } finally {
      setBusy(false);
    }
  };

  const phoneField = (
    <div className="flex flex-col gap-sm">
      <label className="flex flex-col gap-xs font-label text-label text-ink">
        Customer mobile <span className="font-body text-body-sm font-normal text-muted">Optional · for loyalty stamps</span>
        <span className="flex min-h-12 items-center gap-sm rounded-md border border-hairline bg-surface px-md">
          <span className="font-input text-input text-muted">+91</span>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit number"
            value={phone}
            disabled={busy}
            onChange={(event) => {
              setPhone(event.target.value.replace(/\D/g, '').slice(0, 10));
              setReward(null);
            }}
            className="w-full border-0 bg-transparent p-0 font-input text-input text-ink focus:outline-none"
          />
        </span>
      </label>
      {reward ? (
        <div className="flex items-center justify-between gap-sm rounded-md bg-brand-tint px-md py-sm text-brand-strong">
          <span className="font-body text-body-sm" role="status">
            {reward.stampBalance} stamps · up to ₹{reward.rewardCapInr} off
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => setReward(null)}
            className="min-h-tap px-sm font-label text-label underline"
          >
            Remove
          </button>
        </div>
      ) : (
        phone.length === 10 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void checkReward()}
            className="h-11 rounded-md border border-brand font-label text-label text-brand-strong disabled:opacity-50"
          >
            Check 5-stamp reward
          </button>
        )
      )}
    </div>
  );

  const rewardLine = discount > 0 && (
    <div className="flex items-center justify-between font-label text-label text-brand-strong">
      <span>Stamp reward</span>
      <span className="tabular-nums">−₹{discount}</span>
    </div>
  );

  const paymentActions = (
    <div className="grid grid-cols-2 gap-sm">
      <button
        type="button"
        disabled={orderItems.length === 0 || busy}
        onClick={() => void handleApprove('CASH')}
        className="min-h-12 rounded-md bg-success px-sm font-label text-label text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Approve Cash
      </button>
      <button
        type="button"
        disabled={orderItems.length === 0 || busy}
        onClick={() => void handleApprove('COUNTER_UPI')}
        className="min-h-12 rounded-md border border-success bg-surface px-sm font-label text-label text-success hover:bg-success-tint disabled:cursor-not-allowed disabled:opacity-50"
      >
        Approve UPI
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-counter-order-title"
    >
      <div className="flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-surface shadow-xl sm:h-auto sm:max-h-[92dvh] sm:rounded-xl">
        <header className="flex shrink-0 items-center justify-between gap-md border-b border-hairline px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 id="new-counter-order-title" className="font-h2 text-h2 text-ink">
              New walk-in order
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new order"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-2"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:grid md:grid-cols-12">
          <section aria-label="Menu items" className="flex min-h-0 flex-1 flex-col gap-2 p-2 md:col-span-7 md:border-r md:gap-3 md:p-5">
            <label className="flex min-h-11 shrink-0 items-center gap-sm rounded-md border border-hairline bg-surface-2 px-3 focus-within:border-action focus-within:ring-1 focus-within:ring-action md:px-md">
              <Search className="h-5 w-5 shrink-0 text-muted" />
              <input
                type="search"
                placeholder="Search all dishes"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  if (event.target.value.trim()) setCategory('ALL');
                }}
                className="w-full min-w-0 border-0 bg-transparent p-0 font-input text-input text-ink focus:outline-none"
              />
            </label>

            <nav aria-label="Filter menu by category" className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                aria-pressed={category === 'ALL'}
                onClick={() => setCategory('ALL')}
                className={`min-h-9 shrink-0 rounded-full border px-3 font-label text-label ${
                  category === 'ALL'
                    ? 'border-brand bg-brand text-white'
                    : 'border-hairline bg-surface text-ink-2'
                }`}
              >
                All
              </button>
              {MENU_CATEGORIES.map((itemCategory) => (
                <button
                  key={itemCategory}
                  type="button"
                  aria-pressed={category === itemCategory}
                  onClick={() => setCategory(itemCategory)}
                  className={`min-h-9 shrink-0 rounded-full border px-3 font-label text-label ${
                    category === itemCategory
                      ? 'border-brand bg-brand text-white'
                      : 'border-hairline bg-surface text-ink-2'
                  }`}
                >
                  {CATEGORY_LABELS[itemCategory]}
                </button>
              ))}
            </nav>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
              {available.length === 0 ? (
                <p className="rounded-lg border border-dashed border-hairline px-4 py-8 text-center font-body text-body-sm text-muted">
                  No available dishes match this selection.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-2">
                  {available.map((item) => {
                    const qty = selected[item.id] || 0;
                    return (
                      <article
                        key={item.id}
                        className={`flex min-h-12 items-center justify-between gap-2 rounded-lg border px-3 py-1 transition-colors sm:min-h-14 sm:px-4 ${
                          qty > 0
                            ? 'border-brand bg-brand-tint'
                            : 'border-hairline bg-surface'
                        }`}
                      >
                        <button
                          type="button"
                          aria-label={`Add one ${item.name}, ₹${item.priceInr}`}
                          onClick={() => addOne(item.id)}
                          className="flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-action"
                        >
                          <span className="block min-w-0 flex-1 truncate font-body text-body-sm font-semibold leading-5 text-ink">
                            {item.name}
                          </span>
                          <span className="shrink-0 font-price text-body-sm text-ink tabular-nums">
                            ₹{item.priceInr}
                          </span>
                        </button>
                        {qty === 0 ? (
                          <button
                            type="button"
                            aria-label={`Add ${item.name}`}
                            onClick={() => addOne(item.id)}
                            className="inline-flex h-10 min-w-16 shrink-0 items-center justify-center gap-0.5 rounded-md bg-action px-2 font-label text-label text-white hover:bg-action/90 sm:h-11"
                          >
                            <Plus className="h-4 w-4" />
                            Add
                          </button>
                        ) : (
                          <div className="inline-flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Remove one ${item.name}`}
                              onClick={() => removeOne(item.id)}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-hairline bg-surface text-ink hover:bg-surface-2 sm:h-11 sm:w-11"
                            >
                              <Minus className="h-5 w-5" />
                            </button>
                            <span className="min-w-6 text-center font-h2 text-h2 text-ink tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Add one ${item.name}`}
                              onClick={() => addOne(item.id)}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-action text-white hover:bg-action/90 sm:h-11 sm:w-11"
                            >
                              <Plus className="h-5 w-5" />
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <aside aria-label="Order summary" className="hidden min-h-0 flex-col gap-md overflow-y-auto bg-surface-2 p-5 md:col-span-5 md:flex">
            <div className="flex items-center justify-between">
              <h3 className="font-h2 text-[17px] font-semibold text-ink">Order summary</h3>
              <span className="rounded-full bg-surface px-3 py-1 font-label text-label text-muted">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            {orderItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-hairline bg-surface px-4 py-6 font-body text-body-sm text-muted">
                Choose dishes from the menu to start this order.
              </p>
            ) : (
              <ul className="max-h-64 divide-y divide-hairline overflow-y-auto rounded-lg border border-hairline bg-surface px-3">
                {orderItems.map((item) => (
                  <li key={item.menuItemId} className="flex items-center justify-between gap-sm py-3">
                    <span className="min-w-0 flex-1 truncate font-body text-body-sm text-ink">
                      {item.name}
                      <span className="ml-1 text-muted">₹{item.priceInr}</span>
                    </span>
                    <div className="inline-flex shrink-0 items-center gap-xs">
                      <button
                        type="button"
                        aria-label={`Remove one ${item.name}`}
                        onClick={() => removeOne(item.menuItemId)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-hairline hover:bg-surface-2"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-6 text-center font-price text-body-sm tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        aria-label={`Add one ${item.name}`}
                        onClick={() => addOne(item.menuItemId)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-hairline hover:bg-surface-2"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="w-16 shrink-0 text-right font-price text-body-sm tabular-nums">
                      ₹{item.priceInr * item.qty}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {phoneField}

            <div className="mt-auto space-y-3 border-t border-hairline pt-4">
              {rewardLine}
              <div className="flex items-center justify-between">
                <span className="font-label text-label text-muted">{discount > 0 ? 'To pay' : 'Total'}</span>
                <span className="font-h1 text-h1 text-ink tabular-nums">₹{total - discount}</span>
              </div>
              {paymentActions}
            </div>
          </aside>
        </div>

        <footer className="shrink-0 space-y-2 border-t border-hairline bg-surface px-3 py-3 pb-4 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] md:hidden">
          {rewardLine}
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex min-w-0 items-center gap-2 font-label text-label text-muted">
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span className="truncate">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
            </span>
            <span className="font-h2 text-h2 text-ink tabular-nums">₹{total - discount}</span>
          </div>
          <details className="group rounded-md bg-surface-2 px-3 py-2">
            <summary className="cursor-pointer list-none font-label text-label text-action">
              Customer phone for loyalty stamps <span className="font-body font-normal text-muted">(optional)</span>
            </summary>
            <div className="pt-3">{phoneField}</div>
          </details>
          {paymentActions}
        </footer>
      </div>
    </div>
  );
}
