'use client';

import { useMemo, useState } from 'react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { OrderSheet } from '@/frontend/features/customer/OrderSheet';

/** Sticky order summary. Appears with the first item; opens the order sheet. */
export function CartBar() {
  const { cart, menuItems } = useMurlidhar();
  const [sheetOpen, setSheetOpen] = useState(false);

  const { count, total } = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of menuItems) {
      const qty = cart[item.id] ?? 0;
      count += qty;
      total += qty * item.priceInr;
    }
    return { count, total };
  }, [cart, menuItems]);

  return (
    <>
      {count > 0 && (
        <footer className="slide-up fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-md px-phone-gutter py-sm">
            <p className="flex flex-col">
              <span className="font-h2 text-h2 tabular-nums text-ink">
                <span key={total} className="tick">₹{total}</span>
              </span>
              <span className="font-body text-caption text-muted">
                {count} {count === 1 ? 'item' : 'items'}
              </span>
            </p>
            <button type="button" onClick={() => setSheetOpen(true)} className="btn btn-lg btn-primary px-xl">
              View order
            </button>
          </div>
        </footer>
      )}
      <OrderSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}
