'use client';

import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { Modal } from '@/frontend/components/ui/Modal';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { QtyStepper } from '@/frontend/components/ui/QtyStepper';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { useCustomer } from '@/frontend/features/customer/useCustomer';
import { MenuItem } from '@/shared/types';

interface OrderSheetProps {
  open: boolean;
  onClose: () => void;
}

export function OrderSheet({ open, onClose }: OrderSheetProps) {
  const router = useRouter();
  const { cart, menuItems, addToCart, removeFromCart, createToken } = useMurlidhar();

  const [phone, setPhone] = useState(process.env.NODE_ENV === 'development' ? '9876543210' : '');
  const { customer, refresh: refreshCustomer } = useCustomer(open);
  const [status, setStatus] = useState<'idle' | 'busy' | 'done'>('idle');
  const [phoneError, setPhoneError] = useState('');
  // Placing the order empties the cart; keep showing what was ordered until the next page.
  const placedItems = useRef<(MenuItem & { qty: number })[]>([]);

  const cartItems = menuItems
    .filter((item) => item.isAvailable && (cart[item.id] ?? 0) > 0)
    .map((item) => ({ ...item, qty: cart[item.id] }));
  const items = status === 'idle' ? cartItems : placedItems.current;
  const totalInr = items.reduce((sum, item) => sum + item.priceInr * item.qty, 0);

  const close = () => {
    if (status === 'idle') onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (status !== 'idle') return;
    if (!customer && phone.length !== 10) {
      setPhoneError('Enter a 10-digit mobile number.');
      return;
    }
    setPhoneError('');
    placedItems.current = cartItems;
    setStatus('busy');
    const token = await createToken({ phone: customer ? undefined : phone });
    if (!token) {
      // If the customer was signed out meanwhile, this brings the number field back.
      void refreshCustomer();
      setStatus('idle');
      return;
    }
    setStatus('done');
    router.push(`/token/${token.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      variant="sheet"
      labelledBy="order-sheet-title"
      className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-lg"
    >
      <header className="flex items-center justify-between border-b border-hairline py-xs pl-phone-gutter pr-xs">
        <h2 id="order-sheet-title" className="font-h2 text-h2 text-ink">Your order</h2>
        <button type="button" onClick={close} aria-label="Close order" className="icon-btn">
          <X className="h-5 w-5" />
        </button>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-md overflow-y-auto px-phone-gutter py-md">
        {items.length === 0 ? (
          <p className="rise-in py-lg text-center font-body text-body text-muted">
            Your order is empty. Add a dish from the menu.
          </p>
        ) : (
          <ul>
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-md border-t border-hairline py-sm first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="font-body text-body font-semibold text-ink">{item.name}</p>
                  <p className="font-body text-caption tabular-nums text-muted">₹{item.priceInr} each</p>
                </div>
                <QtyStepper
                  name={item.name}
                  qty={item.qty}
                  onAdd={() => addToCart(item.id)}
                  onRemove={() => removeFromCart(item.id)}
                />
                <span className="w-14 text-right font-price text-price tabular-nums text-ink">
                  ₹{item.priceInr * item.qty}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-baseline justify-between border-t border-hairline pt-md">
          <span className="font-h2 text-h3 text-ink">Pay at the counter</span>
          <span className="font-h1 text-h1 tabular-nums text-ink">₹{totalInr}</span>
        </div>

        {customer === undefined ? (
          <div aria-hidden="true" className="skeleton h-[92px]" />
        ) : customer ? (
          <p className="font-body text-body-sm text-ink-2">
            Ordering as <strong className="font-semibold text-ink">{customer.name}</strong>. This order is added to your
            account when the counter approves it.
          </p>
        ) : (
          <PhoneField
            id="order-phone"
            label="Mobile number"
            value={phone}
            onChange={(digits) => {
              setPhone(digits);
              setPhoneError('');
            }}
            error={phoneError}
            hint={
              <>
                Saved with your order.{' '}
                <Link href="/account" className="underline underline-offset-2">Sign in to collect stamps</Link>
              </>
            }
          />
        )}

        <StateButton
          type="submit"
          state={status}
          busyLabel="Placing order…"
          doneLabel="Order placed"
          disabled={items.length === 0 || customer === undefined}
          className="btn-lg btn-primary w-full"
        >
          Get my token
        </StateButton>
      </form>
    </Modal>
  );
}
