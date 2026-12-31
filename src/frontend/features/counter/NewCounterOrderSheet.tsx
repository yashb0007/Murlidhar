'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { GlideTabs } from '@/frontend/components/ui/GlideTabs';
import { Modal } from '@/frontend/components/ui/Modal';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { QtyStepper } from '@/frontend/components/ui/QtyStepper';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { MENU_CATEGORIES } from '@/shared/menu-data';
import { MenuCategory, OrderItem, PaymentMode } from '@/shared/types';

interface NewCounterOrderSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (tokenCode: string, mode: PaymentMode, paid: number, reward: number, missingAccount: boolean) => void;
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

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  ...MENU_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
];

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
  const [reward, setReward] = useState<{ stampBalance: number; rewardCapInr: number; customerName: string } | null>(null);
  const [busy, setBusy] = useState<PaymentMode | 'REWARD' | null>(null);

  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (!item.isAvailable) return false;
      if (q) return item.name.toLowerCase().includes(q);
      return category === 'ALL' || item.category === category;
    });
  }, [category, menuItems, search]);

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
    setBusy(mode);
    try {
      const token = await createWalkInOrder(orderItems, mode, phone, reward !== null);
      if (!token) return;
      const applied = token.rewardAppliedInr ?? 0;
      onCreated(token.tokenCode, mode, token.totalInr - applied, applied, phone !== '' && !token.hasAccount);
      setSelected({});
      setPhone('');
      setReward(null);
      onClose();
    } finally {
      setBusy(null);
    }
  };

  const checkReward = async () => {
    if (busy) return;
    setBusy('REWARD');
    try {
      setReward(await quoteWalkInReward(phone));
    } finally {
      setBusy(null);
    }
  };

  const toPay = total - discount;

  const phoneFields = (id: string) => (
    <div className="flex flex-col gap-xs">
      <PhoneField
        id={id}
        label="Customer mobile"
        value={phone}
        disabled={busy !== null}
        onChange={(digits) => {
          setPhone(digits);
          setReward(null);
        }}
        hint="Optional. Stamps need an account with this number."
      />
      {reward ? (
        <div className="rise-in flex items-center justify-between gap-sm rounded-sm bg-brand-tint px-md py-xs text-brand-strong">
          <span className="font-body text-body-sm" role="status">
            {reward.stampBalance} stamps · up to ₹{reward.rewardCapInr} off
            <span className="block text-caption">First check that this is {reward.customerName}.</span>
          </span>
          <button type="button" disabled={busy !== null} onClick={() => setReward(null)} className="link min-h-tap">
            Remove
          </button>
        </div>
      ) : (
        phone.length === 10 && (
          <StateButton
            type="button"
            state={busy === 'REWARD' ? 'busy' : 'idle'}
            busyLabel="Checking…"
            disabled={busy !== null}
            onClick={() => void checkReward()}
            className="rise-in btn-secondary"
          >
            Check 5-stamp reward
          </StateButton>
        )
      )}
    </div>
  );

  const payment = (
    <div className="flex flex-col gap-sm">
      {discount > 0 && (
        <p className="flex justify-between font-body text-body-sm tabular-nums text-brand-strong">
          Stamp reward <span>−₹{discount}</span>
        </p>
      )}
      <p className="flex items-baseline justify-between">
        <span className="font-body text-body-sm text-muted">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>
        <span className="font-h1 text-h1 tabular-nums text-ink">
          <span key={toPay} className="tick">₹{toPay}</span>
        </span>
      </p>
      <div className="grid grid-cols-2 gap-sm">
        {(['CASH', 'COUNTER_UPI'] as const).map((mode) => (
          <StateButton
            key={mode}
            type="button"
            state={busy === mode ? 'busy' : 'idle'}
            busyLabel="Approving…"
            disabled={orderItems.length === 0 || busy !== null}
            onClick={() => void handleApprove(mode)}
            className={`min-h-14 px-sm ${mode === 'CASH' ? 'btn-approve' : 'btn-approve-outline'}`}
          >
            Approve {mode === 'CASH' ? 'Cash' : 'UPI'} ₹{toPay}
          </StateButton>
        ))}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="new-counter-order-title"
      overlayClassName="max-sm:p-0"
      className="flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden sm:h-[min(720px,92dvh)] sm:rounded-lg"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-hairline py-xs pl-md pr-xs sm:pl-lg">
        <h2 id="new-counter-order-title" className="font-h2 text-h2 text-ink">New walk-in order</h2>
        <button type="button" onClick={onClose} aria-label="Close new order" className="icon-btn">
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-12">
        <section aria-label="Menu items" className="flex min-h-0 flex-1 flex-col gap-3 p-md md:col-span-7 md:border-r md:border-hairline md:p-lg">
          <label className="field shrink-0">
            <Search className="h-5 w-5 shrink-0 text-muted" />
            <input
              type="search"
              aria-label="Search all dishes"
              placeholder="Search all dishes"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                if (event.target.value.trim()) setCategory('ALL');
              }}
            />
          </label>

          <GlideTabs label="Menu category" tabs={CATEGORY_TABS} value={category} onChange={setCategory} />

          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1">
            {available.length === 0 ? (
              <p className="py-xl text-center font-body text-body-sm text-muted">No available dishes match.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-sm lg:grid-cols-2">
                {available.map((item) => {
                  const qty = selected[item.id] ?? 0;
                  return (
                    <li key={item.id}>
                      {/* 10px row, 1px border, 4px padding: 5px inner corners */}
                      <button
                        type="button"
                        aria-label={`Add one ${item.name}, ₹${item.priceInr}${qty > 0 ? `, ${qty} in order` : ''}`}
                        onClick={() => addOne(item.id)}
                        className={`flex min-h-14 w-full items-center gap-sm rounded-md border p-xs pl-3 text-left transition-[background-color,border-color] duration-150 ${
                          qty > 0 ? 'border-brand bg-brand-tint' : 'border-hairline bg-surface hover:border-control'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-body text-body-sm font-semibold text-ink">{item.name}</span>
                          <span className="block font-body text-caption tabular-nums text-muted">₹{item.priceInr}</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xs font-price text-price tabular-nums ${
                            qty > 0 ? 'bg-brand text-surface' : 'bg-surface-2 text-brand-strong'
                          }`}
                        >
                          {qty > 0 ? <span key={qty} className="tick">{qty}</span> : <Plus className="h-5 w-5" />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <aside aria-label="Order summary" className="hidden min-h-0 flex-col bg-surface-2 md:col-span-5 md:flex">
          <div className="flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto p-lg">
            {orderItems.length === 0 ? (
              <p className="font-body text-body-sm text-muted">Tap a dish to add it. Tap again for more.</p>
            ) : (
              <ul>
                {orderItems.map((item) => (
                  <li key={item.menuItemId} className="flex items-center gap-sm border-t border-hairline py-sm first:border-t-0 first:pt-0">
                    <span className="min-w-0 flex-1 font-body text-body-sm text-ink">{item.name}</span>
                    <QtyStepper
                      name={`${item.name} in order`}
                      qty={item.qty}
                      onAdd={() => addOne(item.menuItemId)}
                      onRemove={() => removeOne(item.menuItemId)}
                    />
                    <span className="w-14 shrink-0 text-right font-price text-price tabular-nums text-ink">
                      ₹{item.priceInr * item.qty}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {phoneFields('walk-in-phone')}
          </div>
          <div className="border-t border-hairline p-lg">{payment}</div>
        </aside>
      </div>

      <footer className="flex max-h-[55dvh] shrink-0 flex-col gap-xs overflow-y-auto border-t border-hairline px-md py-sm md:hidden">
        {orderItems.length > 0 && (
          <details>
            <summary className="link flex min-h-tap cursor-pointer items-center">Edit order or add phone</summary>
            <ul className="pb-sm">
              {orderItems.map((item) => (
                <li key={item.menuItemId} className="flex items-center gap-sm py-xs font-body text-body-sm text-ink">
                  <span className="min-w-0 flex-1">{item.name}</span>
                  <QtyStepper
                    name={`${item.name} in order`}
                    qty={item.qty}
                    onAdd={() => addOne(item.menuItemId)}
                    onRemove={() => removeOne(item.menuItemId)}
                  />
                </li>
              ))}
            </ul>
            {phoneFields('walk-in-phone-mobile')}
          </details>
        )}
        {payment}
      </footer>
    </Modal>
  );
}
