'use client';

import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { OrderItem, PaymentMode } from '@/shared/types';

interface NewCounterOrderSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tokenCode: string, mode: PaymentMode, total: number) => void;
}

export function NewCounterOrderSheet({
  open,
  onClose,
  onCreated,
}: NewCounterOrderSheetProps) {
  const { menuItems, createWalkInOrder } = useMurlidhar();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [phone, setPhone] = useState('');

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter(
      (m) => m.isAvailable && (!q || m.name.toLowerCase().includes(q))
    );
  }, [menuItems, search]);

  if (!open) return null;

  const orderItems: OrderItem[] = Object.entries(selected)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const m = menuItems.find((x) => x.id === id);
      return m ? { menuItemId: m.id, name: m.name, priceInr: m.priceInr, qty } : null;
    })
    .filter((x): x is OrderItem => x !== null);

  const total = orderItems.reduce((sum, i) => sum + i.priceInr * i.qty, 0);

  const addOne = (id: string) =>
    setSelected((p) => ({ ...p, [id]: (p[id] || 0) + 1 }));
  const removeOne = (id: string) =>
    setSelected((p) => {
      const cur = p[id] || 0;
      const next = { ...p };
      if (cur <= 1) delete next[id];
      else next[id] = cur - 1;
      return next;
    });

  const handleApprove = async (mode: PaymentMode) => {
    if (orderItems.length === 0) return;
    const tok = await createWalkInOrder(orderItems, mode, phone);
    if (!tok) return;
    onCreated(tok.tokenCode, mode, tok.totalInr);
    setSelected({});
    setPhone('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-surface border border-hairline rounded-lg max-h-[90vh] flex flex-col overflow-hidden">
        <header className="px-lg py-md border-b border-hairline flex items-center justify-between">
          <div>
            <h2 className="font-h2 text-h2 text-ink">New counter order (Walk-in)</h2>
            <p className="font-body text-body-sm text-muted">
              Every sale through here counts in the closeout. Stamps follow the ₹100 rule automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new order"
            className="w-tap h-tap rounded-full inline-flex items-center justify-center hover:bg-surface-2"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left: Compact menu grid */}
          <div className="md:col-span-7 border-b md:border-b-0 md:border-r border-hairline p-md overflow-y-auto flex flex-col gap-sm">
            <label className="flex items-center min-h-tap rounded-md bg-surface-2 border border-hairline px-md gap-sm">
              <Search className="w-5 h-5 text-muted" />
              <input
                type="search"
                placeholder="Search dish..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-sm">
              {available.map((m) => {
                const qty = selected[m.id] || 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => addOne(m.id)}
                    className={`p-sm rounded-md border text-left flex flex-col justify-between gap-xs min-h-[72px] ${
                      qty > 0
                        ? 'border-brand bg-brand-tint'
                        : 'border-hairline bg-surface hover:bg-surface-2'
                    }`}
                  >
                    <span className="font-body text-body-sm font-medium text-ink leading-tight">
                      {m.name}
                    </span>
                    <div className="flex items-center justify-between w-full">
                      <span className="font-price text-body-sm text-ink tabular-nums">
                        ₹{m.priceInr}
                      </span>
                      {qty > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brand text-surface font-label text-[11px] tabular-nums">
                          ×{qty}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Order summary + Approve */}
          <div className="md:col-span-5 p-md flex flex-col justify-between gap-md overflow-y-auto bg-surface-2">
            <div className="flex flex-col gap-sm">
              <h3 className="font-h2 text-[17px] font-semibold text-ink">Order summary</h3>
              {orderItems.length === 0 ? (
                <p className="font-body text-body-sm text-muted py-md">
                  Tap dishes on the left to add them.
                </p>
              ) : (
                <ul className="divide-y divide-hairline bg-surface border border-hairline rounded-md px-sm">
                  {orderItems.map((i) => (
                    <li key={i.menuItemId} className="py-sm flex items-center justify-between gap-sm">
                      <span className="font-body text-body-sm text-ink truncate flex-1">
                        {i.name}
                      </span>
                      <div className="inline-flex items-center gap-xs">
                        <button
                          type="button"
                          onClick={() => removeOne(i.menuItemId)}
                          className="w-8 h-8 rounded border border-hairline inline-flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center font-price text-body-sm tabular-nums">
                          {i.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => addOne(i.menuItemId)}
                          className="w-8 h-8 rounded border border-hairline inline-flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="w-12 text-right font-price text-body-sm tabular-nums">
                        ₹{i.priceInr * i.qty}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-xs pt-sm">
                <label className="font-label text-label text-ink">
                  Customer mobile (optional, for stamps)
                </label>
                <div className="flex items-center min-h-tap rounded-md bg-surface border border-hairline px-md gap-sm">
                  <span className="font-input text-input text-muted">+91</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-transparent border-0 p-0 font-input text-input text-ink focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-sm pt-sm border-t border-hairline">
              <div className="flex items-center justify-between">
                <span className="font-h2 text-h2 text-ink">Total</span>
                <span className="font-h1 text-h1 text-ink tabular-nums">₹{total}</span>
              </div>
              <button
                type="button"
                disabled={orderItems.length === 0}
                onClick={() => handleApprove('CASH')}
                className="w-full h-14 rounded-md bg-success text-surface font-h2 text-h2 disabled:opacity-50"
              >
                Approve Cash ₹{total}
              </button>
              <button
                type="button"
                disabled={orderItems.length === 0}
                onClick={() => handleApprove('COUNTER_UPI')}
                className="w-full h-14 rounded-md bg-surface text-success border-2 border-success font-h2 text-h2 disabled:opacity-50"
              >
                Approve UPI ₹{total}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
