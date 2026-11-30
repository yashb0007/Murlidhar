'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { X, CheckCircle2, Info, Minus, Plus } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { SHOP_INFO } from '@/shared/menu-data';
import { TurnstileWidget } from '@/frontend/features/customer/TurnstileWidget';

interface OrderSheetProps {
  open: boolean;
  onClose: () => void;
}

export function OrderSheet({ open, onClose }: OrderSheetProps) {
  const router = useRouter();
  const { cart, menuItems, addToCart, removeFromCart, createToken } = useMurlidhar();

  const [phone, setPhone] = useState(
    process.env.NODE_ENV === 'development'
      ? '9876543210'
      : ''
  );
  const [name, setName] = useState('');
  const [optInWa, setOptInWa] = useState(false); // Strictly UNCHECKED by default
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState('');
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);

  if (!open) return null;

  const cartEntries = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = menuItems.find((m) => m.id === id);
      return item ? { ...item, qty } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalInr = cartEntries.reduce((sum, i) => sum + i.priceInr * i.qty, 0);
  const qualifiesForStamp = totalInr >= SHOP_INFO.minStampInr;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) {
      setPhoneError('Enter a 10-digit mobile number');
      return;
    }
    if (!turnstileToken) {
      setPhoneError('Complete the security check first');
      return;
    }
    setPhoneError('');
    const token = await createToken({
      phone: digits,
      name,
      optInWhatsapp: optInWa,
      turnstileToken,
    });
    if (!token) return;
    try {
      sessionStorage.setItem('toi_last_order_token', token.id);
    } catch (reason) {
      console.error('Unable to keep the customer card session:', reason);
    }
    onClose();
    router.push(`/token/${token.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-sheet-title"
    >
      <div className="w-full max-w-md bg-surface rounded-t-lg border-t border-hairline max-h-[92vh] flex flex-col overflow-hidden">
        {/* Handle bar + Header */}
        <div className="px-phone-gutter pt-sm pb-md border-b border-hairline flex flex-col gap-sm">
          <div className="w-10 h-1 rounded-full bg-hairline mx-auto" />
          <div className="flex items-center justify-between">
            <h2 id="order-sheet-title" className="font-h2 text-h2 text-ink">
              Your order
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close order sheet"
              className="w-tap h-tap inline-flex items-center justify-center rounded-full text-muted hover:bg-surface-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-phone-gutter py-md flex flex-col gap-md">
          {/* Item list with steppers */}
          <ul className="divide-y divide-hairline">
            {cartEntries.map((item) => (
              <li key={item.id} className="py-sm flex items-center justify-between gap-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-body text-body text-ink font-semibold truncate">
                    {item.name}
                  </p>
                  <p className="font-price text-body-sm text-muted tabular-nums">
                    ₹{item.priceInr} each
                  </p>
                </div>
                <div className="flex items-center gap-md shrink-0">
                  <div className="inline-flex items-center border border-brand rounded-md bg-surface overflow-hidden">
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Decrease ${item.name}`}
                      className="w-10 h-10 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-7 text-center font-price text-price text-brand-strong tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(item.id)}
                      aria-label={`Increase ${item.name}`}
                      className="w-10 h-10 inline-flex items-center justify-center text-brand-strong hover:bg-brand-tint"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="w-14 text-right font-price text-price text-ink tabular-nums">
                    ₹{item.priceInr * item.qty}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {/* Total */}
          <div className="border-t border-hairline pt-md flex items-center justify-between">
            <span className="font-h2 text-h2 text-ink">Total</span>
            <span className="font-h1 text-[22px] font-bold text-ink tabular-nums">
              ₹{totalInr}
            </span>
          </div>

          {/* Stamp qualification banner */}
          {qualifiesForStamp ? (
            <div className="rounded-md bg-success-tint border border-success/20 px-md py-sm flex items-center gap-sm text-success">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="font-body text-body-sm font-medium">
                This order earns 1 stamp when paid at the counter.
              </span>
            </div>
          ) : (
            <div className="rounded-md bg-brand-tint border border-brand/20 px-md py-sm flex items-center gap-sm text-brand-strong">
              <Info className="w-5 h-5 shrink-0" />
              <span className="font-body text-body-sm">
                Add ₹{SHOP_INFO.minStampInr - totalInr} more to earn a stamp. Visits under ₹100 still count.
              </span>
            </div>
          )}

          {/* Mobile number input */}
          <div className="flex flex-col gap-xs">
            <label htmlFor="customer-phone" className="font-label text-label text-ink">
              Mobile number
            </label>
            <div
              className={`flex items-center min-h-tap rounded-md bg-surface border px-md gap-sm focus-within:ring-1 ${
                phoneError
                  ? 'border-danger focus-within:border-danger focus-within:ring-danger'
                  : 'border-hairline focus-within:border-action focus-within:ring-action'
              }`}
            >
              <span className="font-input text-input text-muted font-medium select-none">+91</span>
              <input
                id="customer-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="98220 07821"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                  if (phoneError) setPhoneError('');
                }}
                className="w-full bg-transparent border-0 p-0 font-input text-input text-ink placeholder:text-subtle focus:outline-none tabular-nums"
              />
            </div>
            {phoneError ? (
              <p className="font-label text-label text-danger">{phoneError}</p>
            ) : (
              <p className="font-body text-[13px] text-muted">
                Your stamps are saved to this number.
              </p>
            )}
          </div>

          {/* Optional name */}
          <div className="flex flex-col gap-xs">
            <label htmlFor="customer-name" className="font-label text-label text-ink">
              Name (for the counter, optional)
            </label>
            <input
              id="customer-name"
              type="text"
              placeholder="e.g. Aarav"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-tap rounded-md bg-surface border border-hairline px-md font-input text-input text-ink placeholder:text-subtle focus:border-action focus:ring-1 focus:ring-action focus:outline-none"
            />
          </div>

          {/* WhatsApp opt-in — strictly UNCHECKED by default */}
          <div className="flex flex-col gap-xs">
            <label className="flex items-start gap-sm cursor-pointer min-h-tap py-xs">
              <input
                type="checkbox"
                checked={optInWa}
                onChange={(e) => setOptInWa(e.target.checked)}
                className="mt-1 w-5 h-5 rounded-sm border-hairline text-action focus:ring-action"
              />
              <span className="font-body text-body-sm text-ink-2">
                Send me offers on WhatsApp (about 1 a month). Stop anytime.
              </span>
            </label>
            <div className="flex items-center gap-md pl-7">
              <button
                type="button"
                onClick={() => setShowPrivacyInfo((v) => !v)}
                className="font-label text-label text-action underline text-left"
              >
                How we use your number
              </button>
              <Link href="/privacy" className="font-label text-label text-muted underline">
                Privacy page
              </Link>
            </div>
            {showPrivacyInfo && (
              <div className="ml-7 rounded-md bg-surface-2 border border-hairline p-sm text-[13px] text-ink-2 flex flex-col gap-xs">
                <p>
                  We use your mobile number to create your counter token and count your
                  stamps.
                </p>
                <p>
                  WhatsApp offers are completely optional and sent only if you tick the box above.
                </p>
              </div>
            )}
          </div>

          <TurnstileWidget onVerify={setTurnstileToken} />

          {/* Submit */}
          <div className="flex flex-col gap-xs pb-sm">
            <button
              type="submit"
              disabled={cartEntries.length === 0}
              className="w-full h-14 rounded-md bg-action text-surface font-h2 text-h2 inline-flex items-center justify-center hover:opacity-95 disabled:opacity-50"
            >
              Get my token
            </button>
            <p className="font-body text-[13px] text-muted text-center">
              You&apos;ll pay ₹{totalInr} by Cash or UPI at the counter. No online payment.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
