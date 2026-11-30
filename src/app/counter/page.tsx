'use client';

import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { maskPhone, SHOP_INFO } from '@/shared/menu-data';
import { OrderToken, PaymentMode } from '@/shared/types';
import { PinGateModal } from '@/frontend/features/counter/PinGateModal';
import { AdjustItemsSheet } from '@/frontend/features/counter/AdjustItemsSheet';
import { NewCounterOrderSheet } from '@/frontend/features/counter/NewCounterOrderSheet';

type QueueTab = 'WAITING' | 'EXPIRED' | 'DONE';

export default function CounterPage() {
  const {
    tokens,
    activeStaff,
    approveToken,
    rejectToken,
    reviveAndApproveToken,
  } = useMurlidhar();

  const [tab, setTab] = useState<QueueTab>('WAITING');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [adjustToken, setAdjustToken] = useState<OrderToken | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
        (t) =>         t.status === 'APPROVED_PAID' || t.status === 'REJECTED' || t.status === 'VOIDED'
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
        (t.customerPhone ? maskPhone(t.customerPhone) : t.phoneLast4 ?? '').includes(q)
    );
  }, [tab, waitingTokens, expiredTokens, doneTokens, search]);

  const selectedToken = useMemo(() => {
    return (
      activeList.find((t) => t.id === selectedId) ||
      activeList[0] ||
      null
    );
  }, [activeList, selectedId]);

  const handleApprove = (token: OrderToken, mode: PaymentMode) => {
    approveToken(token.id, mode, false);
    const earned = token.totalInr >= SHOP_INFO.minStampInr;
    showToast(
      `${token.tokenCode} approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${token.totalInr}${
        earned ? ' · +1 stamp' : ' · Visit counted'
      }`
    );
  };

  const handleRevive = (token: OrderToken, mode: PaymentMode) => {
    reviveAndApproveToken(token.id, mode);
    showToast(
      `${token.tokenCode} revived & approved · ${
        mode === 'CASH' ? 'Cash' : 'UPI'
      } ₹${token.totalInr}`
    );
  };

  const handleReject = (token: OrderToken) => {
    rejectToken(token.id, 'Not paid');
    showToast(`${token.tokenCode} rejected · Not paid`);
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

      {/* Top Counter Bar */}
      <header className="bg-surface border-b border-hairline px-tablet-gutter py-sm flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-sm shrink-0">
          <Link
            href="/"
            aria-label="Customer Menu"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center border border-hairline hover:bg-surface-2"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="inline-flex items-center gap-xs px-sm py-xs rounded-md hover:bg-surface-2"
          >
            <UserCheck className="w-4 h-4 text-action" />
            <span className="font-h2 text-h2 text-ink">
              Counter · {activeStaff?.name || 'Sign in'}
            </span>
          </button>
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-success-tint text-success font-label text-label">
            <span className="w-2.5 h-2.5 rounded-full bg-success" />
            <span>Live</span>
          </span>
        </div>

        {/* Numeric Token Search */}
        <div className="flex-1 min-w-[200px] max-w-xs">
          <label className="sr-only" htmlFor="token-search">
            Token number
          </label>
          <div className="flex items-center h-14 rounded-md bg-surface-2 border border-hairline px-md gap-sm focus-within:border-action focus-within:ring-1 focus-within:ring-action">
            <Search className="w-5 h-5 text-muted" />
            <input
              id="token-search"
              type="search"
              inputMode="numeric"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Token number (e.g. 104)"
              className="w-full bg-transparent border-0 p-0 font-input text-input text-ink placeholder:text-subtle focus:outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-sm shrink-0">
          <Link
            href="/counter/login"
            className="inline-flex items-center justify-center gap-xs h-14 px-md rounded-md bg-surface-2 text-ink border border-hairline font-label text-label hover:bg-hairline"
          >
            <span>Switch PIN</span>
          </Link>
          <button
            type="button"
            onClick={() => setNewOrderOpen(true)}
            className="inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-surface text-action border border-action font-label text-label hover:bg-action-tint"
          >
            <Plus className="w-5 h-5" />
            <span>New counter order</span>
          </button>
        </div>
      </header>

      {/* Queue Tabs */}
      <nav
        aria-label="Queue status"
        className="bg-surface border-b border-hairline px-tablet-gutter flex items-center gap-lg overflow-x-auto"
      >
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
      </nav>

      {/* Two-Pane Counter Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-lg p-tablet-gutter max-w-7xl w-full mx-auto">
        {/* Left Pane: Queue List */}
        <section aria-label="Token queue" className="lg:col-span-5 flex flex-col gap-sm">
          {activeList.length === 0 ? (
            <div className="bg-surface border border-hairline rounded-lg p-lg text-center text-muted font-body text-body-sm">
              No tokens in this tab. New orders appear here automatically.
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
                        {t.customerPhone ? maskPhone(t.customerPhone) : `•••• ${t.phoneLast4 ?? '----'}`}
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
                  </div>
                </button>
              );
            })
          )}
        </section>

        {/* Right Pane: Selected Token Detail */}
        <section
          aria-label="Selected token detail"
          className="lg:col-span-7 bg-surface border border-hairline rounded-lg p-lg flex flex-col justify-between gap-lg self-start"
        >
          {!selectedToken ? (
            <p className="font-body text-body text-muted py-lg text-center">
              Select a token from the queue to view details.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-md">
                <header className="flex flex-wrap items-center justify-between gap-md border-b border-hairline pb-md">
                  <div className="flex items-baseline gap-md">
                    <h2 className="font-mono text-h1 text-ink font-bold tabular-nums">
                      {selectedToken.tokenCode}
                    </h2>
                    <span className="font-mono text-mono-sm text-muted tabular-nums">
                      {selectedToken.customerPhone
                        ? maskPhone(selectedToken.customerPhone)
                        : `•••• ${selectedToken.phoneLast4 ?? '----'}`}
                    </span>
                    {selectedToken.customerName && (
                      <span className="font-body text-body-sm text-ink-2">
                        ({selectedToken.customerName})
                      </span>
                    )}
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
                      {selectedToken.totalInr >= SHOP_INFO.minStampInr
                        ? 'Earns 1 stamp on approval'
                        : 'Visit counted (orders ₹100+ earn a stamp)'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              {selectedToken.status === 'PENDING_COUNTER_PAY' && (
                <div className="flex flex-col gap-sm pt-sm">
                  <button
                    type="button"
                    onClick={() => handleApprove(selectedToken, 'CASH')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-success text-surface font-h2 text-h2 hover:opacity-95"
                  >
                    <Banknote className="w-5 h-5" />
                    <span>Approve Cash ₹{selectedToken.totalInr}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApprove(selectedToken, 'COUNTER_UPI')}
                    className="w-full inline-flex items-center justify-center gap-sm h-14 px-md rounded-md bg-surface text-success border-2 border-success font-h2 text-h2 hover:bg-success-tint"
                  >
                    <Smartphone className="w-5 h-5" />
                    <span>Approve UPI ₹{selectedToken.totalInr}</span>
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
                      onClick={() => handleReject(selectedToken)}
                      className="inline-flex items-center justify-center gap-xs h-14 px-md rounded-md bg-surface text-danger border border-danger font-label text-label hover:bg-danger-tint"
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
        onCreated={(code, mode, total) =>
          showToast(
            `${code} walk-in approved · ${mode === 'CASH' ? 'Cash' : 'UPI'} ₹${total}`
          )
        }
      />
    </div>
  );
}
