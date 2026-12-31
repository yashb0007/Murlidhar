'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { Modal } from '@/frontend/components/ui/Modal';
import { QtyStepper } from '@/frontend/components/ui/QtyStepper';
import { StateButton } from '@/frontend/components/ui/StateButton';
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    setItems(token.items.map((item) => ({ ...item })));
    setSearch('');
  }, [token]);

  const suggestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menuItems
      .filter((item) => item.isAvailable && (query ? item.name.toLowerCase().includes(query) : QUICK_ADDONS.includes(item.id)))
      .slice(0, 6);
  }, [menuItems, search]);

  const newTotal = items.reduce((sum, item) => sum + item.priceInr * item.qty, 0);

  const addItem = (id: string) => {
    const menuItem = menuItems.find((item) => item.id === id);
    setItems((previous) => {
      if (previous.some((item) => item.menuItemId === id)) {
        return previous.map((item) => (item.menuItemId === id ? { ...item, qty: item.qty + 1 } : item));
      }
      return menuItem
        ? [...previous, { menuItemId: id, name: menuItem.name, priceInr: menuItem.priceInr, qty: 1 }]
        : previous;
    });
  };

  const removeItem = (id: string) =>
    setItems((previous) =>
      previous
        .map((item) => (item.menuItemId === id ? { ...item, qty: item.qty - 1 } : item))
        .filter((item) => item.qty > 0)
    );

  const handleSave = async () => {
    if (!token || items.length === 0 || saving) return;
    setSaving(true);
    const saved = await adjustTokenItems(token.id, items);
    setSaving(false);
    if (!saved) return;
    onSaved(token.tokenCode, newTotal);
    onClose();
  };

  return (
    <Modal open={token !== null} onClose={onClose} variant="drawer" labelledBy="adjust-title" className="flex h-full w-full max-w-md flex-col">
      <header className="flex items-center justify-between border-b border-hairline py-xs pl-lg pr-sm">
        <h2 id="adjust-title" className="font-h2 text-h2 text-ink">Adjust {token?.tokenCode}</h2>
        <button type="button" onClick={onClose} aria-label="Close adjust items" className="icon-btn">
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-lg overflow-y-auto px-lg py-md">
        <ul>
          {items.map((item) => (
            <li key={item.menuItemId} className="flex items-center gap-md border-t border-hairline py-sm first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="font-body text-body font-semibold text-ink">{item.name}</p>
                <p className="font-body text-caption tabular-nums text-muted">₹{item.priceInr} each</p>
              </div>
              <QtyStepper
                name={item.name}
                qty={item.qty}
                onAdd={() => addItem(item.menuItemId)}
                onRemove={() => removeItem(item.menuItemId)}
              />
              <span className="w-14 text-right font-price text-price tabular-nums text-ink">
                ₹{item.priceInr * item.qty}
              </span>
            </li>
          ))}
        </ul>

        <div>
          <label className="field">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              type="search"
              aria-label="Find a dish to add"
              placeholder="Add a dish"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <ul className="pt-xs">
            {suggestions.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-label={`Add ${item.name}, ₹${item.priceInr}`}
                  onClick={() => {
                    addItem(item.id);
                    setSearch('');
                  }}
                  className="flex min-h-tap w-full items-center gap-sm rounded-sm px-md text-left font-body text-body-sm text-ink hover:bg-surface-2"
                >
                  <span className="flex-1">{item.name}</span>
                  <span className="tabular-nums text-muted">₹{item.priceInr}</span>
                  <Plus className="h-4 w-4 text-brand-strong" />
                </button>
              </li>
            ))}
          </ul>
          {search && suggestions.length === 0 && (
            <p className="px-md font-body text-body-sm text-muted">No available dish matches.</p>
          )}
        </div>
      </div>

      <footer className="flex flex-col gap-sm border-t border-hairline px-lg py-md">
        <p className="flex items-baseline justify-between">
          <span className="font-body text-body-sm text-muted">
            New total{token && token.totalInr !== newTotal ? `, was ₹${token.totalInr}` : ''}
          </span>
          <span className="font-h1 text-h1 tabular-nums text-ink">₹{newTotal}</span>
        </p>
        <StateButton
          type="button"
          state={saving ? 'busy' : 'idle'}
          busyLabel="Saving…"
          disabled={items.length === 0}
          onClick={() => void handleSave()}
          className="btn-lg btn-primary w-full"
        >
          Save changes
        </StateButton>
        <p className="text-center font-body text-caption text-muted">
          Updates the customer&apos;s screen. Lower bills are flagged in the closeout.
        </p>
      </footer>
    </Modal>
  );
}
