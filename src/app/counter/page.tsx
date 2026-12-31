'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  Award,
  Banknote,
  Smartphone,
  Pencil,
  X,
  RotateCcw,
  CheckCircle2,
  UserCheck,
  ArrowLeft,
  LockKeyhole,
  ClipboardList,
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { OrderToken, PaymentMode } from '@/shared/types';
import { PinGateModal } from '@/frontend/features/counter/PinGateModal';
import { AdjustItemsSheet } from '@/frontend/features/counter/AdjustItemsSheet';
import { LinkCustomerForm } from '@/frontend/features/counter/LinkCustomerForm';
import { NewCounterOrderSheet } from '@/frontend/features/counter/NewCounterOrderSheet';

type QueueTab = 'WAITING' | 'EXPIRED' | 'DONE';

export default function CounterPage() {
  const {
    tokens,
    activeStaff,
    staffSessionChecked,
    approveToken,
    rejectToken,
    reviveAndApproveToken,
    quoteReward,
  } = useMurlidhar();

  const [tab, setTab] = useState<QueueTab>('WAITING');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [adjustToken, setAdjustToken] = useState<OrderToken | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [rewardQuote, setRewardQuote] = useState<{ discountInr: number; toPayInr: number; stampBalance: number } | null>(null);
  const [rewardLoading, setRewardLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const waitingTokens = useMemo(
    () =>
      tokens
        .filter((t) => t.status === 'PENDING_COUNTER_PAY')
        .sort(
          (a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime()
        ),
    [tokens]
  );

  const expiredTokens = useMemo(
    () => tokens.filter((t) => t.status === 'EXPIRED'),
    [tokens]
  );

  const doneTokens = useMemo(
    () =>
      tokens.filter(
        (t) => t.status === 'APPROVED_PAID' || t.status === 'REJECTED' || t.status === 'VOIDED'
      ),
    [tokens]
  );

  const activeList = useMemo(() => {
    const base =
      tab === 'WAITING'
        ? waitingTokens
        : tab === 'EXPIRED'
          ? expiredTokens
          : doneTokens;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.tokenCode.toLowerCase().includes(q) ||
        (t.phoneLast4 ?? t.contactPhoneLast4 ?? '').includes(q)
    );
  }, [tab, waitingTokens, expiredTokens, doneTokens, search]);

  const selectedToken = useMemo(() => {
    return (
      activeList.find((t) => t.id === selectedId) ||
      activeList[0] ||
      null
    );
  }, [activeList, selectedId]);

  useEffect(() => {
    // A quote is only valid for this order, customer and total.
    setRewardQuote(null);
  }, [selectedToken?.id, selectedToken?.phoneLast4, selectedToken?.totalInr]);

  const handleApprove = async (token: OrderToken, mode: PaymentMode) => {
    if (processingId) return;
    setProcessingId(token.id);
    try {
      const result = await approveToken(token.id, mode, rewardQuote !== null);
      if (!result) return;
      const reward = result.rewardAppliedInr > 0 ? ` · ₹${result.rewardAppliedInr} reward` : '';
      const stamp = result.stampDelta === 1 ? '+1 stamp' : 'Visit counted';
      showToast(`${token.tokenCode} approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${result.paidInr}${reward} · ${stamp}`);
      setRewardQuote(null);
    } finally {
      setProcessingId(null);
    }
  };

  const handleRevive = async (token: OrderToken, mode: PaymentMode) => {
    if (processingId) return;
    setProcessingId(token.id);
    try {
      const result = await reviveAndApproveToken(token.id, mode);
      if (result) showToast(`${token.tokenCode} revived & approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${result.paidInr}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (token: OrderToken) => {
    if (processingId) return;
    setProcessingId(token.id);
    try {
      if (await rejectToken(token.id, 'Not paid')) showToast(`${token.tokenCode} rejected · Not paid`);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-2">
      {/* S6 Top-Right Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-4 right-4 z-50 rounded-md bg-success text-surface px-md py-sm shadow-md flex items-center gap-sm font-label text-label"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-sm px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:gap-lg lg:px-8">
          <div className="flex min-w-0 items-center gap-sm">
            <Link
              href="/"
              aria-label="Customer menu"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-hairline hover:bg-surface-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="font-label text-label uppercase tracking-wide text-muted">Staff terminal</p>
              <h1 className="truncate font-h2 text-h2 text-ink">
                Counter{activeStaff ? ` · ${activeStaff.name}` : ''}
              </h1>
            </div>
            <span
              className={`ml-auto inline-flex shrink-0 items-center gap-xs rounded-full px-sm py-xs font-label text-label ${
                activeStaff
                  ? 'bg-success-tint text-success'
                  : staffSessionChecked
                    ? 'bg-warning-tint text-warning'
                    : 'bg-surface-2 text-muted'
              }`}
              role="status"
            >
              <span className={`h-2 w-2 rounded-full ${
                activeStaff ? 'bg-success' : staffSessionChecked ? 'bg-warning' : 'bg-muted'
              }`} />
              {activeStaff ? 'Live' : staffSessionChecked ? 'Sign-in required' : 'Checking session'}
            </span>
          </div>

          {staffSessionChecked && activeStaff && (
            <div className="min-w-0 flex-1 lg:max-w-sm">
              <label className="sr-only" htmlFor="token-search">Search orders</label>
              <div className="flex h-12 items-center gap-sm rounded-md border border-hairline bg-surface-2 px-md focus-within:border-action focus-within:ring-1 focus-within:ring-action">
                <Search className="h-5 w-5 shrink-0 text-muted" />
                <input
                  id="token-search"
                  type="search"
                  inputMode="numeric"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find token or phone last 4"
                  className="w-full min-w-0 border-0 bg-transparent p-0 font-input text-input text-ink placeholder:text-subtle focus:outline-none tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-sm">
            <button
              type="button"
              disabled={!staffSessionChecked}
              onClick={() => setPinModalOpen(true)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-xs rounded-md border border-hairline bg-surface px-md font-label text-label text-ink hover:bg-surface-2 disabled:cursor-wait disabled:opacity-60 sm:flex-none"
            >
              <UserCheck className="h-4 w-4 text-action" />
              {activeStaff ? 'Switch staff' : 'Sign in'}
            </button>
            {staffSessionChecked && activeStaff && (
              <button
                type="button"
                onClick={() => setNewOrderOpen(true)}
                className="inline-flex h-12 flex-1 items-center justify-center gap-xs rounded-md bg-action px-md font-label text-label text-white hover:bg-action/90 sm:flex-none"
              >
                <Plus className="h-5 w-5" />
                <span>New order</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {!staffSessionChecked ? (
        <main className="mx-auto flex w-full max-w-7xl flex-1 items-start justify-center px-4 py-10 sm:px-6 lg:px-8">
          <section className="w-full max-w-lg rounded-xl border border-hairline bg-surface p-8 text-center shadow-sm" role="status">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-surface-2">
              <LockKeyhole className="h-6 w-6 text-muted" />
            </div>
            <h2 className="font-h2 text-h2 text-ink">Checking staff session</h2>
            <p className="mt-2 font-body text-body-sm text-muted">Please wait while we securely load the counter.</p>
          </section>
        </main>
      ) : !activeStaff ? (
        <main className="mx-auto flex w-full max-w-7xl flex-1 items-start justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <section className="w-full max-w-xl rounded-xl border border-hairline bg-surface p-6 text-center shadow-sm sm:p-10">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-action-tint text-action">
              <LockKeyhole className="h-7 w-7" />
            </div>
            <p className="font-label text-label uppercase tracking-wide text-action">Staff access</p>
            <h2 className="mt-2 font-h1 text-h1 text-ink">Sign in to open the counter</h2>
            <p className="mx-auto mt-3 max-w-md font-body text-body text-muted">
              Staff sign-in is required to view orders, take payment, and create walk-in sales. Your actions are recorded to your account.
            </p>
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="mt-7 inline-flex min-h-14 w-full items-center justify-center gap-sm rounded-md bg-action px-lg font-label text-label text-white hover:bg-action/90 sm:w-auto"
            >
              <UserCheck className="h-5 w-5" />
              Sign in with staff PIN
            </button>
          </section>
        </main>
      ) : (
      <>
      <nav
        aria-label="Queue status"
        className="border-b border-hairline bg-surface px-4 sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex w-full max-w-7xl items-center gap-lg overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('WAITING')}
          className={`min-h-tap py-sm border-b-2 font-label text-label whitespace-nowrap ${
            tab === 'WAITING'
              ? 'border-brand text-brand-strong'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Waiting ({waitingTokens.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('EXPIRED')}
          className={`min-h-tap py-sm border-b-2 font-label text-label whitespace-nowrap ${
            tab === 'EXPIRED'
              ? 'border-brand text-brand-strong'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Recently expired ({expiredTokens.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('DONE')}
          className={`min-h-tap py-sm border-b-2 font-label text-label whitespace-nowrap ${
            tab === 'DONE'
              ? 'border-brand text-brand-strong'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          Done today ({doneTokens.length})
        </button>
        </div>
      </nav>

      {/* Two-Pane Counter Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 px-4 py-5 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 lg:col-span-12">
          <div>
            <h2 className="font-h2 text-h2 text-ink">Order queue</h2>
            <p className="mt-1 font-body text-body-sm text-muted">
              Review incoming orders and confirm counter payments.
            </p>
          </div>
          <span className="hidden items-center gap-xs font-label text-label text-muted sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-success" />
            Refreshes automatically
          </span>
        </div>

        {/* Left Pane: Queue List */}
        <section aria-label="Token queue" className="flex flex-col gap-sm lg:col-span-5">
          {activeList.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-surface px-6 py-10 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-muted">
                <ClipboardList className="h-6 w-6" />
              </div>
              <h3 className="font-h2 text-[17px] font-semibold text-ink">
                {search ? 'No matching orders' : tab === 'WAITING' ? 'You’re all caught up' : 'Nothing to show yet'}
              </h3>
              <p className="mt-2 max-w-sm font-body text-body-sm text-muted">
                {search
                  ? 'Try another token number or phone suffix.'
                  : tab === 'WAITING'
                    ? 'New customer orders will appear here as soon as they are placed.'
                    : tab === 'EXPIRED'
                      ? 'Expired orders from the recent queue will appear here.'
                      : 'Orders completed today will appear here.'}
              </p>
            </div>
          ) : (
            activeList.map((t) => {
              const isSelected = selectedToken?.id === t.id;
              const summary = t.items
                .map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name))
                .join(', ');

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left bg-surface rounded-md p-md flex flex-col gap-xs ${
                    isSelected
                      ? 'border-2 border-action'
                      : 'border border-hairline hover:bg-surface-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-sm">
                    <div className="flex items-center gap-sm min-w-0">
                      <span className="font-mono text-h2 text-ink font-semibold tabular-nums">
                        {t.tokenCode}
                      </span>
                      <span className="font-mono text-mono-sm text-muted tabular-nums">
                        {`•••• ${t.phoneLast4 ?? t.contactPhoneLast4 ?? '----'}`}
                      </span>
                    </div>
                    <span className="font-h2 text-h2 text-ink tabular-nums">
                      ₹{t.totalInr}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-muted truncate">{summary}</p>
                  <div className="flex items-center gap-xs pt-xs flex-wrap">
                    {t.status === 'PENDING_COUNTER_PAY' && (
                      <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-action-tint text-action font-label text-label">
                        Awaiting counter payment
                      </span>
                    )}
                    {t.status === 'EXPIRED' && (
                      <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-warning-tint text-warning font-label text-label">
                        Expired
                      </span>
                    )}
                    {t.status === 'APPROVED_PAID' && (
                      <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-tint text-success font-label text-label">
                        Approved · {t.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'Cash'}
                      </span>
                    )}
                    {t.status === 'REJECTED' && (
                      <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-danger-tint text-danger font-label text-label">
                        Rejected
                      </span>
                    )}
                    {t.status === 'VOIDED' && (
                      <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-danger-tint text-danger font-label text-label">
                        Voided
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Right Pane: Selected Token Detail */}
        <section
          aria-label="Selected token detail"
          className="flex min-h-56 flex-col justify-between gap-lg self-start rounded-xl border border-hairline bg-surface p-5 shadow-sm lg:col-span-7 lg:p-6"
        >
          {!selectedToken ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-muted">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="font-h2 text-[17px] font-semibold text-ink">Order details</h3>
              <p className="mt-2 font-body text-body-sm text-muted">Select an order to review items and payment actions.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-md">
                <header className="flex flex-wrap items-center justify-between gap-md border-b border-hairline pb-md">
                  <div className="flex items-baseline gap-md">
                    <h2 className="font-mono text-h1 text-ink font-bold tabular-nums">
                      {selectedToken.tokenCode}
                    </h2>
                    <span className="font-mono text-mono-sm text-muted tabular-nums">
                      {`•••• ${selectedToken.phoneLast4 ?? selectedToken.contactPhoneLast4 ?? '----'}`}
                    </span>
                  </div>

                </header>

                <ul className="divide-y divide-hairline">
                  {selectedToken.items.map((item) => (
                    <li
                      key={item.menuItemId}
                      className="flex items-center justify-between gap-sm py-xs"
                    >
                      <span className="font-body text-body text-ink">
                        {item.name} ×{item.qty}
                      </span>
                      <span className="font-price text-price text-ink tabular-nums">
                        ₹{item.priceInr * item.qty}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-hairline pt-md flex items-center justify-between">
                  <span className="font-h2 text-h2 text-ink">Total</span>
                  <span className="font-h1 text-h1 text-ink tabular-nums">
                    ₹{selectedToken.totalInr}
                  </span>
                </div>

                <div className="bg-brand-tint text-brand-strong rounded-md px-md py-sm flex items-center justify-between gap-sm">
                  <div className="flex items-center gap-sm">
                    <Award className="w-5 h-5 shrink-0" />
                    <span className="font-body text-body-sm">
                      Stamp eligibility is checked against the final paid amount and recent visits.
                    </span>
                  </div>
                </div>

                {(selectedToken.status === 'PENDING_COUNTER_PAY' || selectedToken.status === 'EXPIRED') && (
                  <LinkCustomerForm
                    key={selectedToken.id}
                    orderId={selectedToken.id}
                    phoneLast4={selectedToken.phoneLast4}
                    contactPhoneLast4={selectedToken.contactPhoneLast4}
                  />
                )}
              </div>

              {/* Action Buttons */}
              {selectedToken.status === 'PENDING_COUNTER_PAY' && (
                <div className="flex flex-col gap-sm pt-sm">
                  {selectedToken.phoneLast4 && (
                    <div className="flex flex-col gap-xs">
                      {rewardQuote ? (
                        <div className="flex items-center justify-between rounded-md bg-brand-tint px-md py-sm text-brand-strong">
                          <span className="font-body text-body-sm">
                            {rewardQuote.stampBalance} stamps · ₹{rewardQuote.discountInr} off · Pay ₹{rewardQuote.toPayInr}
                          </span>
                          <button
                            type="button"
                            onClick={() => setRewardQuote(null)}
                            className="font-label text-label underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={rewardLoading || processingId !== null}
                          onClick={async () => {
                            setRewardLoading(true);
                            try {
                              const quote = await quoteReward(selectedToken.id);
                              if (quote) setRewardQuote(quote);
                            } finally {
                              setRewardLoading(false);
                            }
                          }}
                          className="h-11 rounded-md border border-brand text-brand-strong font-label text-label disabled:opacity-50"
                        >
                          {rewardLoading ? 'Checking reward…' : 'Check 5-stamp reward'}
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={processingId !== null}
                    onClick={() => void handleApprove(selectedToken, 'CASH')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-success text-surface font-h2 text-h2 hover:opacity-95 disabled:opacity-50"
                  >
                    <Banknote className="w-5 h-5" />
                    <span>Approve Cash ₹{rewardQuote?.toPayInr ?? selectedToken.totalInr}</span>
                  </button>

                  <button
                    type="button"
                    disabled={processingId !== null}
                    onClick={() => void handleApprove(selectedToken, 'COUNTER_UPI')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-surface text-success border-2 border-success font-h2 text-h2 hover:bg-success-tint disabled:opacity-50"
                  >
                    <Smartphone className="w-5 h-5" />
                    <span>Approve UPI ₹{rewardQuote?.toPayInr ?? selectedToken.totalInr}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-sm pt-xs">
                    <button
                      type="button"
                      onClick={() => setAdjustToken(selectedToken)}
                      className="inline-flex items-center justify-center gap-xs h-14 px-md rounded-md bg-surface text-ink border border-hairline font-label text-label hover:bg-surface-2"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Adjust items</span>
                    </button>
                    <button
                      type="button"
                      disabled={processingId !== null}
                      onClick={() => void handleReject(selectedToken)}
                      className="inline-flex items-center justify-center gap-xs h-14 px-md rounded-md bg-surface text-danger border border-danger font-label text-label hover:bg-danger-tint disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  </div>

                  <p className="font-body text-body-sm text-muted text-center pt-xs">
                    Approving adds the visit and any stamp. You can&apos;t undo this here.
                  </p>
                </div>
              )}

              {selectedToken.status === 'EXPIRED' && (
                <div className="flex flex-col gap-sm pt-sm">
                  <button
                    type="button"
                    onClick={() => handleRevive(selectedToken, 'CASH')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-warning text-surface font-h2 text-h2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span>Revive &amp; approve Cash ₹{selectedToken.totalInr}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevive(selectedToken, 'COUNTER_UPI')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-surface text-warning border-2 border-warning font-h2 text-h2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span>Revive &amp; approve UPI ₹{selectedToken.totalInr}</span>
                  </button>
                  <p className="font-body text-body-sm text-muted text-center">
                    Allowed up to 60 minutes after expiry. Logged with your name ({activeStaff?.name || 'Staff'}).
                  </p>
                </div>
              )}

              {(selectedToken.status === 'APPROVED_PAID' ||
                selectedToken.status === 'REJECTED' ||
                selectedToken.status === 'VOIDED') && (
                <div className="rounded-md bg-surface-2 border border-hairline p-md text-center font-body text-body-sm text-muted">
                  {selectedToken.status === 'APPROVED_PAID'
                    ? `Approved (${selectedToken.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'Cash'}) by ${
                        selectedToken.approvedBy || 'Staff'
                      }.`
                    : selectedToken.status === 'VOIDED'
                      ? 'Voided by the owner.'
                      : `Rejected: ${selectedToken.rejectReason || 'Not paid'}.`}
                </div>
              )}
            </>
          )}
        </section>
      </main>
      </>
      )}

      {/* Modals & Sheets */}
      <PinGateModal open={pinModalOpen} onClose={() => setPinModalOpen(false)} />
      <AdjustItemsSheet
        token={adjustToken}
        onClose={() => setAdjustToken(null)}
        onSaved={(code, total) => showToast(`${code} updated · New total ₹${total}`)}
      />
      <NewCounterOrderSheet
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        onCreated={(code, mode, paid, reward) =>
          showToast(
            `${code} walk-in approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${paid}${reward > 0 ? ` · ₹${reward} reward` : ''}`
          )
        }
      />
    </div>
  );
}
