'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Banknote, Pencil, Plus, RotateCcw, Search, Smartphone, UserCheck } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { OrderToken, PaymentMode } from '@/shared/types';
import { GlideTabs } from '@/frontend/components/ui/GlideTabs';
import { HoldButton } from '@/frontend/components/ui/HoldButton';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { Toast } from '@/frontend/components/ui/Toast';
import { PinGateModal } from '@/frontend/features/counter/PinGateModal';
import { AdjustItemsSheet } from '@/frontend/features/counter/AdjustItemsSheet';
import { LinkCustomerForm } from '@/frontend/features/counter/LinkCustomerForm';
import { NewCounterOrderSheet } from '@/frontend/features/counter/NewCounterOrderSheet';

type QueueTab = 'WAITING' | 'EXPIRED' | 'DONE';

const STATUS_BADGES: Partial<Record<OrderToken['status'], { label: string; className: string }>> = {
  APPROVED_PAID: { label: 'Paid', className: 'bg-success-tint text-success' },
  REJECTED: { label: 'Rejected', className: 'bg-danger-tint text-danger' },
  VOIDED: { label: 'Voided', className: 'bg-danger-tint text-danger' },
};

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
  const [processing, setProcessing] = useState<{ id: string; mode: PaymentMode | 'REJECT' } | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const seenIds = useRef<Set<string> | null>(null);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());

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

  useEffect(() => {
    // Animate only orders that arrive while the queue is open, not the first load.
    if (tokens.length === 0 && seenIds.current === null) return;
    const seen = seenIds.current;
    if (seen) {
      const arrived = tokens.filter((token) => !seen.has(token.id)).map((token) => token.id);
      if (arrived.length > 0) setNewIds(new Set(arrived));
    }
    seenIds.current = new Set([...(seen ?? []), ...tokens.map((token) => token.id)]);
  }, [tokens]);

  const selectToken = (id: string) => {
    setSelectedId(id);
    // On a phone the details sit below the queue.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'start' }));
    }
  };

  const payState = (mode: PaymentMode) => (processing?.mode === mode ? 'busy' : 'idle');

  const handleApprove = async (token: OrderToken, mode: PaymentMode) => {
    if (processing) return;
    setProcessing({ id: token.id, mode });
    try {
      const result = await approveToken(token.id, mode, rewardQuote !== null);
      if (!result) return;
      const reward = result.rewardAppliedInr > 0 ? ` · ₹${result.rewardAppliedInr} reward` : '';
      const stamp = result.stampDelta === 1 ? '+1 stamp' : token.phoneLast4 ? 'Order counted' : 'No account, no stamp';
      showToast(`${token.tokenCode} approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${result.paidInr}${reward} · ${stamp}`);
      setRewardQuote(null);
    } finally {
      setProcessing(null);
    }
  };

  const handleRevive = async (token: OrderToken, mode: PaymentMode) => {
    if (processing) return;
    setProcessing({ id: token.id, mode });
    try {
      const result = await reviveAndApproveToken(token.id, mode);
      if (result) showToast(`${token.tokenCode} revived & approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${result.paidInr}`);
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (token: OrderToken) => {
    if (processing) return;
    setProcessing({ id: token.id, mode: 'REJECT' });
    try {
      if (await rejectToken(token.id, 'Not paid')) showToast(`${token.tokenCode} rejected · Not paid`);
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <Toast message={toast} />

      <header className="sticky top-0 z-30 border-b border-hairline bg-surface">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-lg gap-y-sm px-md py-sm sm:px-tablet-gutter">
          <div className="-ml-3 flex min-w-0 items-center gap-xs">
            <Link href="/" aria-label="Customer menu" className="icon-btn">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="truncate font-h2 text-h2 text-ink">Counter</h1>
          </div>

          {activeStaff && (
            <>
              <label className="field order-last w-full lg:order-none lg:w-80">
                <Search className="h-5 w-5 shrink-0 text-muted" />
                <input
                  type="search"
                  aria-label="Search orders"
                  inputMode="numeric"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Order number or phone last 4"
                  className="tabular-nums"
                />
              </label>
              <div className="ml-auto flex items-center gap-sm">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(true)}
                  aria-label={`Switch staff, signed in as ${activeStaff.name}`}
                  className="btn max-w-48 text-ink-2 hover:bg-surface-2"
                >
                  <UserCheck className="h-4 w-4 shrink-0" />
                  <span className="hidden truncate sm:inline">{activeStaff.name}</span>
                </button>
                <button type="button" onClick={() => setNewOrderOpen(true)} className="btn btn-primary">
                  <Plus className="h-5 w-5" />
                  New order
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {!staffSessionChecked ? (
        <main role="status" aria-label="Loading the counter" className="mx-auto grid w-full max-w-7xl gap-lg px-md py-lg sm:px-tablet-gutter lg:grid-cols-12">
          <div className="flex flex-col gap-sm lg:col-span-5">
            {[0, 1, 2].map((row) => <div key={row} className="skeleton h-20" />)}
          </div>
          <div className="skeleton h-80 lg:col-span-7" />
        </main>
      ) : !activeStaff ? (
        <main className="mx-auto w-full max-w-md px-md py-xl">
          <section className="card p-lg">
            <h2 className="font-h1 text-h1 text-ink">Sign in to open the counter</h2>
            <p className="mt-sm font-body text-body text-muted">
              Your PIN puts your name on every approval, rejection and walk-in order.
            </p>
            <button type="button" onClick={() => setPinModalOpen(true)} className="btn btn-lg btn-primary mt-lg w-full">
              Sign in with staff PIN
            </button>
          </section>
        </main>
      ) : (
        <>
          <div className="border-b border-hairline bg-surface">
            <div className="mx-auto max-w-7xl px-md sm:px-tablet-gutter">
              <GlideTabs
                label="Queue"
                variant="underline"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'WAITING', label: 'Waiting', count: waitingTokens.length },
                  { value: 'EXPIRED', label: 'Recently expired', count: expiredTokens.length },
                  { value: 'DONE', label: 'Done today', count: doneTokens.length },
                ]}
              />
            </div>
          </div>

          <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-start gap-lg px-md py-lg sm:px-tablet-gutter lg:grid-cols-12">
            <section aria-label="Orders" className={activeList.length === 0 ? 'lg:col-span-12' : 'lg:col-span-5'}>
              {activeList.length === 0 ? (
                <div key={tab} className="card rise-in px-lg py-xl text-center">
                  <h2 className="font-h2 text-h2 text-ink">
                    {search ? 'No matching orders' : tab === 'WAITING' ? 'No one is waiting' : 'Nothing here yet'}
                  </h2>
                  <p className="mt-xs font-body text-body-sm text-muted">
                    {search
                      ? 'Try another order number or phone ending.'
                      : tab === 'WAITING'
                        ? 'New orders appear here within 10 seconds.'
                        : tab === 'EXPIRED'
                          ? 'Orders not paid within 30 minutes appear here.'
                          : 'Paid and rejected orders appear here.'}
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-sm">
                  {activeList.map((token) => {
                    const isSelected = selectedToken?.id === token.id;
                    const badge = STATUS_BADGES[token.status];
                    return (
                      <li key={token.id} className={newIds.has(token.id) ? 'rise-in' : ''}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => selectToken(token.id)}
                          className={`w-full rounded-lg border bg-surface p-md text-left transition-[border-color,box-shadow] duration-150 ${
                            isSelected ? 'border-brand ring-1 ring-brand' : 'border-hairline hover:border-control'
                          }`}
                        >
                          <span className="flex items-baseline gap-sm">
                            <span className="font-h2 text-h2 tabular-nums text-ink">{token.tokenCode}</span>
                            <span className="font-body text-caption tabular-nums text-muted">
                              {token.phoneLast4 ?? token.contactPhoneLast4
                                ? `•••• ${token.phoneLast4 ?? token.contactPhoneLast4}`
                                : ''}
                            </span>
                            <span className="ml-auto font-h2 text-h2 tabular-nums text-ink">₹{token.totalInr}</span>
                          </span>
                          <span className="mt-xs flex items-center gap-sm">
                            <span className="min-w-0 flex-1 truncate font-body text-body-sm text-muted">
                              {token.items.map((item) => (item.qty > 1 ? `${item.name} ×${item.qty}` : item.name)).join(', ')}
                            </span>
                            {badge && (
                              <span className={`rounded-full px-sm py-0.5 font-label text-caption font-medium ${badge.className}`}>
                                {badge.label}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {selectedToken && (
              <section
                ref={detailRef}
                aria-label={`Order ${selectedToken.tokenCode}`}
                className="card flex scroll-mt-36 flex-col gap-lg p-md sm:p-lg lg:sticky lg:top-24 lg:col-span-7"
              >
                <header className="flex items-end justify-between gap-md">
                  <div>
                    <p className="font-body text-body-sm text-muted">Order</p>
                    <h2 className="font-h1 text-h1 tabular-nums text-ink">{selectedToken.tokenCode}</h2>
                  </div>
                  <p className="font-display text-display tabular-nums text-ink">
                    <span key={`${selectedToken.id}-${selectedToken.totalInr}`} className="tick">
                      ₹{selectedToken.totalInr}
                    </span>
                  </p>
                </header>

                <ul className="border-t border-hairline pt-sm">
                  {selectedToken.items.map((item) => (
                    <li key={item.menuItemId} className="flex items-baseline justify-between gap-sm py-xs font-body text-body text-ink">
                      <span>
                        {item.name} <span className="text-muted">×{item.qty}</span>
                      </span>
                      <span className="tabular-nums">₹{item.priceInr * item.qty}</span>
                    </li>
                  ))}
                </ul>

                {(selectedToken.status === 'PENDING_COUNTER_PAY' || selectedToken.status === 'EXPIRED') && (
                  <div className="flex flex-col gap-sm border-t border-hairline pt-md">
                    <LinkCustomerForm
                      key={selectedToken.id}
                      orderId={selectedToken.id}
                      customerName={selectedToken.customerName}
                      phoneLast4={selectedToken.phoneLast4}
                      contactPhoneLast4={selectedToken.contactPhoneLast4}
                    />
                    {selectedToken.status === 'PENDING_COUNTER_PAY' && selectedToken.phoneLast4 && (
                      rewardQuote ? (
                        <div className="rise-in flex items-center justify-between gap-sm rounded-sm bg-brand-tint px-md py-xs text-brand-strong">
                          <span className="font-body text-body-sm" role="status">
                            {rewardQuote.stampBalance} stamps · ₹{rewardQuote.discountInr} off · Pay ₹{rewardQuote.toPayInr}
                            <span className="block text-caption">First check that this is {selectedToken.customerName}.</span>
                          </span>
                          <button type="button" onClick={() => setRewardQuote(null)} className="link min-h-tap">
                            Remove
                          </button>
                        </div>
                      ) : (
                        <StateButton
                          type="button"
                          state={rewardLoading ? 'busy' : 'idle'}
                          busyLabel="Checking…"
                          disabled={processing !== null}
                          onClick={async () => {
                            setRewardLoading(true);
                            try {
                              const quote = await quoteReward(selectedToken.id);
                              if (quote) setRewardQuote(quote);
                            } finally {
                              setRewardLoading(false);
                            }
                          }}
                          className="btn-secondary w-full"
                        >
                          Check 5-stamp reward
                        </StateButton>
                      )
                    )}
                  </div>
                )}

                {selectedToken.status === 'PENDING_COUNTER_PAY' && (
                  <div className="flex flex-col gap-sm">
                    <div className="grid gap-sm sm:grid-cols-2">
                      <StateButton
                        type="button"
                        state={payState('CASH')}
                        busyLabel="Approving…"
                        disabled={processing !== null}
                        onClick={() => void handleApprove(selectedToken, 'CASH')}
                        className="btn-lg btn-approve"
                      >
                        <Banknote className="h-5 w-5" />
                        Approve Cash ₹{rewardQuote?.toPayInr ?? selectedToken.totalInr}
                      </StateButton>
                      <StateButton
                        type="button"
                        state={payState('COUNTER_UPI')}
                        busyLabel="Approving…"
                        disabled={processing !== null}
                        onClick={() => void handleApprove(selectedToken, 'COUNTER_UPI')}
                        className="btn-lg btn-approve-outline"
                      >
                        <Smartphone className="h-5 w-5" />
                        Approve UPI ₹{rewardQuote?.toPayInr ?? selectedToken.totalInr}
                      </StateButton>
                    </div>
                    <div className="grid grid-cols-2 gap-sm">
                      <button type="button" onClick={() => setAdjustToken(selectedToken)} className="btn btn-secondary">
                        <Pencil className="h-4 w-4" />
                        Adjust items
                      </button>
                      <HoldButton
                        key={selectedToken.id}
                        action="reject"
                        confirmMessage={`Reject order ${selectedToken.tokenCode} as not paid?`}
                        disabled={processing !== null}
                        onConfirm={() => void handleReject(selectedToken)}
                      />
                    </div>
                    <p className="pt-xs text-center font-body text-caption text-muted">
                      Approving counts the order and any stamp. Only the owner can void it.
                    </p>
                  </div>
                )}

                {selectedToken.status === 'EXPIRED' && (
                  <div className="flex flex-col gap-sm">
                    <div className="grid gap-sm sm:grid-cols-2">
                      <StateButton
                        type="button"
                        state={payState('CASH')}
                        busyLabel="Approving…"
                        disabled={processing !== null}
                        onClick={() => void handleRevive(selectedToken, 'CASH')}
                        className="btn-lg btn-approve"
                      >
                        <RotateCcw className="h-5 w-5" />
                        Revive, Cash ₹{selectedToken.totalInr}
                      </StateButton>
                      <StateButton
                        type="button"
                        state={payState('COUNTER_UPI')}
                        busyLabel="Approving…"
                        disabled={processing !== null}
                        onClick={() => void handleRevive(selectedToken, 'COUNTER_UPI')}
                        className="btn-lg btn-approve-outline"
                      >
                        <RotateCcw className="h-5 w-5" />
                        Revive, UPI ₹{selectedToken.totalInr}
                      </StateButton>
                    </div>
                    <p className="text-center font-body text-caption text-muted">
                      Revives and approves in one step, up to 60 minutes after expiry. Logged as {activeStaff.name}.
                    </p>
                  </div>
                )}

                {STATUS_BADGES[selectedToken.status] && (
                  <p className="border-t border-hairline pt-md font-body text-body-sm text-muted">
                    {selectedToken.status === 'APPROVED_PAID'
                      ? `Paid by ${selectedToken.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'cash'}${
                          selectedToken.rewardAppliedInr ? `, ₹${selectedToken.rewardAppliedInr} stamp reward used` : ''
                        }.`
                      : selectedToken.status === 'VOIDED'
                        ? 'Voided by the owner.'
                        : `Rejected: ${selectedToken.rejectReason || 'Not paid'}.`}
                  </p>
                )}
              </section>
            )}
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
        onCreated={(code, mode, paid, reward, missingAccount) =>
          showToast(
            `${code} walk-in approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${paid}${reward > 0 ? ` · ₹${reward} reward` : ''}${missingAccount ? ' · No account, no stamp' : ''}`
          )
        }
      />
    </div>
  );
}
