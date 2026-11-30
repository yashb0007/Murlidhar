'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { AuditEvent } from '@/shared/types';

export default function CloseoutPage() {
  const { auditEvents, voidAuditEvent } = useMurlidhar();
  const [summary, setSummary] = useState<{
    date: string;
    cashTotalInr: number;
    counterUpiTotalInr: number;
    rewardsRedeemedInr: number;
    orders: { payment_mode: string }[];
    savedCloseout: {
      opening_float_inr: number;
      counted_cash_inr: number;
      counted_upi_inr: number;
    } | null;
  } | null>(null);
  const [countedCash, setCountedCash] = useState('');
  const [upiReceived, setUpiReceived] = useState('');
  const [openingFloatInput, setOpeningFloatInput] = useState('0');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [voidTarget, setVoidTarget] = useState<AuditEvent | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [auditFilter, setAuditFilter] = useState<string>('ALL');

  const loadCloseout = useCallback(async () => {
    const response = await fetch('/api/owner/closeout', { cache: 'no-store' });
    const result = await response.json() as typeof summary & { error?: string };
    if (!response.ok || !result) {
      throw new Error(result?.error || `Unable to load closeout (${response.status}).`);
    }
    setSummary(result);
    if (result.savedCloseout) {
      setOpeningFloatInput(String(result.savedCloseout.opening_float_inr));
      setCountedCash(String(result.savedCloseout.counted_cash_inr));
      setUpiReceived(String(result.savedCloseout.counted_upi_inr));
    }
  }, []);

  useEffect(() => {
    void loadCloseout().catch((reason: unknown) =>
      setLoadError(reason instanceof Error ? reason.message : 'Unable to load closeout.')
    );
  }, [loadCloseout]);

  const openingFloat = Number(openingFloatInput) || 0;
  const cashApproved = summary?.cashTotalInr ?? 0;
  const expectedCash = openingFloat + cashApproved;
  const upiApproved = summary?.counterUpiTotalInr ?? 0;
  const cashOrderCount = summary?.orders.filter((order) => order.payment_mode === 'CASH').length ?? 0;
  const upiOrderCount = summary?.orders.filter((order) => order.payment_mode === 'COUNTER_UPI').length ?? 0;
  const filteredAudits = auditEvents.filter((row) => {
    if (auditFilter === 'ALL') return true;
    if (auditFilter === 'REJECT') return row.action === 'Reject';
    if (auditFilter === 'ADJUST') return row.action === 'Adjust';
    if (auditFilter === 'REVIVE') return row.action.startsWith('Revive');
    if (auditFilter === 'VOID') return row.action === 'Void approval';
    return true;
  });

  const cashDiff = (Number(countedCash) || 0) - expectedCash;
  const upiDiff = (Number(upiReceived) || 0) - upiApproved;

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;
    await voidAuditEvent(voidTarget.id, voidReason.trim());
    await loadCloseout().catch((reason: unknown) =>
      setLoadError(reason instanceof Error ? reason.message : 'Unable to refresh closeout.')
    );
    setVoidTarget(null);
    setVoidReason('');
  };

  const handleSaveCloseout = async () => {
    if (!summary) return;
    setSaving(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/owner/closeout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: summary.date,
          openingFloatInr: openingFloat,
          countedCashInr: Number(countedCash),
          countedUpiInr: Number(upiReceived),
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || `Unable to save closeout (${response.status}).`);
      setSavedMsg(true);
      await loadCloseout();
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Unable to save closeout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col pb-xl">
      <OwnerHeader title={`Closeout · ${summary?.date ?? 'Today'}`} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-tablet-gutter flex flex-col gap-lg">
        {loadError && (
          <p role="alert" className="rounded-md border border-danger/30 bg-danger-tint p-md text-danger">
            {loadError}
          </p>
        )}

        {/* Cash vs Counter UPI Reconciliation */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          <div className="bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-h2 text-h2 text-ink">Cash</h2>
            <div className="flex flex-col gap-xs font-body text-body-sm text-ink-2">
              <div className="flex justify-between">
                <label htmlFor="opening-float">Opening float</label>
                <input
                  id="opening-float"
                  type="number"
                  min={0}
                  value={openingFloatInput}
                  onChange={(e) => { setOpeningFloatInput(e.target.value); setSavedMsg(false); }}
                  className="w-36 rounded border border-hairline bg-surface px-sm py-xs text-right font-price tabular-nums"
                />
              </div>
              <div className="flex justify-between">
                <span>Cash approved ({cashOrderCount} orders)</span>
                <span className="font-price tabular-nums">₹{cashApproved.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between pt-xs border-t border-hairline font-semibold text-ink">
                <span>Expected in drawer</span>
                <span className="font-price tabular-nums">₹{expectedCash.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="counted-cash" className="font-label text-label text-ink">
                Counted cash (₹)
              </label>
              <input
                id="counted-cash"
                type="number"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-h2 text-h2 text-ink tabular-nums focus:border-action focus:outline-none"
              />
            </div>

            <p
              className={`font-label text-label ${
                cashDiff === 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {countedCash === ''
                ? 'Enter counted cash to reconcile'
                : cashDiff === 0
                ? 'Matches expected drawer'
                : cashDiff < 0
                  ? `Short by ₹${Math.abs(cashDiff)}`
                  : `Over by ₹${cashDiff}`}
            </p>
          </div>

          <div className="bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-h2 text-h2 text-ink">Counter UPI</h2>
            <div className="flex flex-col gap-xs font-body text-body-sm text-ink-2">
              <div className="flex justify-between">
                <span>UPI approved ({upiOrderCount} orders)</span>
                <span className="font-price tabular-nums">₹{upiApproved.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex flex-col gap-xs mt-auto">
              <label htmlFor="upi-received" className="font-label text-label text-ink">
                UPI received (from your UPI app or soundbox)
              </label>
              <input
                id="upi-received"
                type="number"
                value={upiReceived}
                onChange={(e) => setUpiReceived(e.target.value)}
                className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-h2 text-h2 text-ink tabular-nums focus:border-action focus:outline-none"
              />
            </div>

            <p
              className={`font-label text-label ${
                upiDiff === 0 ? 'text-success' : 'text-danger'
              }`}
            >
              {upiReceived === ''
                ? 'Enter UPI received to reconcile'
                : upiDiff === 0
                ? 'Matches'
                : upiDiff < 0
                  ? `Short by ₹${Math.abs(upiDiff)}`
                  : `Over by ₹${upiDiff}`}
            </p>
          </div>
        </section>

        <p className="font-body text-body-sm text-muted">
          Rewards redeemed today: {summary?.rewardsRedeemedInr ?? 0} (already deducted).
        </p>

        {/* Check these flags */}
        <section className="bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-h2 text-h2 text-ink">Check these</h2>
            {auditFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setAuditFilter('ALL')}
                className="font-label text-label text-action underline"
              >
                Show all audit rows
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-sm">
            {[
              { key: 'REJECT', label: `${auditEvents.filter((a) => a.action === 'Reject').length} rejected tokens` },
              { key: 'ADJUST', label: `${auditEvents.filter((a) => a.action === 'Adjust').length} adjusted bills` },
              { key: 'REVIVE', label: `${auditEvents.filter((a) => a.action.startsWith('Revive')).length} expired revived` },
              { key: 'VOID', label: `${auditEvents.filter((a) => a.action === 'Void approval').length} voided approvals` },
            ].map((flag) => (
              <button
                key={flag.key}
                type="button"
                onClick={() => setAuditFilter((cur) => (cur === flag.key ? 'ALL' : flag.key))}
                className={`rounded-md border px-md py-sm flex items-center gap-sm text-left transition-colors ${
                  auditFilter === flag.key
                    ? 'bg-warning text-surface border-warning'
                    : 'bg-warning-tint border-warning/20 text-warning hover:bg-warning/10'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="font-label text-label">{flag.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Immutable Audit Log */}
        <section className="bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md overflow-x-auto">
          <h2 className="font-h2 text-h2 text-ink">
            Audit log {auditFilter !== 'ALL' ? `(${auditFilter})` : ''}
          </h2>
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b-2 border-ink font-mono text-[12px] text-muted">
                <th className="py-sm pr-md">Time</th>
                <th className="py-sm pr-md">Staff</th>
                <th className="py-sm pr-md">Action</th>
                <th className="py-sm pr-md">Token</th>
                <th className="py-sm pr-md">Amount</th>
                <th className="py-sm pr-md">Detail</th>
                <th className="py-sm text-right">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-body text-body-sm">
              {filteredAudits.map((row) => (
                <tr key={row.id} className={row.voided ? 'opacity-50' : ''}>
                  <td className="py-sm pr-md tabular-nums">{row.timestamp}</td>
                  <td className="py-sm pr-md font-medium text-ink">{row.staffName}</td>
                  <td className="py-sm pr-md">{row.action}</td>
                  <td className="py-sm pr-md font-mono text-mono-sm">{row.tokenCode}</td>
                  <td className="py-sm pr-md font-price tabular-nums">
                    {row.amountDeltaInr < 0
                      ? `−₹${Math.abs(row.amountDeltaInr)}`
                      : `₹${row.amountDeltaInr}`}
                  </td>
                  <td className="py-sm pr-md text-muted">{row.detail}</td>
                  <td className="py-sm text-right">
                    {!row.voided &&
                      (row.action === 'Approve cash' || row.action === 'Approve UPI') && (
                        <button
                          type="button"
                          onClick={() => setVoidTarget(row)}
                          className="px-sm py-1 rounded border border-danger text-danger font-label text-[12px] hover:bg-danger-tint"
                        >
                          Void
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Save Closeout */}
        <div className="flex items-center justify-end gap-md">
          {savedMsg && (
            <span className="inline-flex items-center gap-xs text-success font-label text-label">
              <CheckCircle2 className="w-4 h-4" />
              Closeout saved
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleSaveCloseout()}
            disabled={saving || !summary || countedCash === '' || upiReceived === ''}
            className="h-14 px-xl rounded-md bg-action text-surface font-h2 text-h2"
          >
            {saving ? 'Saving…' : 'Save closeout'}
          </button>
        </div>
      </main>

      {/* O2-b Void Approval Dialog */}
      {voidTarget && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmVoid}
            className="w-full max-w-md bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-h2 text-h2 text-ink">
                Void approval {voidTarget.tokenCode} (₹{voidTarget.amountDeltaInr})?
              </h2>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="w-10 h-10 rounded-full inline-flex items-center justify-center hover:bg-surface-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="font-body text-body-sm text-muted">
              Removes any earned stamp and moves ₹{voidTarget.amountDeltaInr} out of today&apos;s total.
            </p>
            <input
              type="text"
              required
              placeholder="Required reason (e.g. duplicate tap)"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-input text-input text-ink focus:border-danger focus:outline-none"
            />
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="min-h-tap px-md rounded-md border border-hairline font-label text-label text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-tap px-md rounded-md bg-danger text-surface font-label text-label"
              >
                Void approval
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
