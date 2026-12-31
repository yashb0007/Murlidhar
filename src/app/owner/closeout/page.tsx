'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '@/frontend/components/ui/Modal';
import { StateButton } from '@/frontend/components/ui/StateButton';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { AuditEvent } from '@/shared/types';

type AuditFilter = 'ALL' | 'REJECT' | 'ADJUST' | 'REVIVE' | 'VOID';

const AUDIT_FLAGS: { key: AuditFilter; label: string; matches: (action: string) => boolean }[] = [
  { key: 'REJECT', label: 'Rejected orders', matches: (action) => action === 'Reject' },
  { key: 'ADJUST', label: 'Adjusted bills', matches: (action) => action === 'Adjust' },
  { key: 'REVIVE', label: 'Expired, then revived', matches: (action) => action.startsWith('Revive') },
  { key: 'VOID', label: 'Voided approvals', matches: (action) => action === 'Void approval' },
];

const formatInr = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const countOrders = (count: number) => `${count} ${count === 1 ? 'order' : 'orders'}`;
/** Turns raw event codes such as OWNER_PROVISIONED into words. */
const humanize = (text: string) =>
  /^[A-Z]+(_[A-Z]+)+$/.test(text) ? text[0] + text.slice(1).toLowerCase().replaceAll('_', ' ') : text;

function Difference({ entered, difference }: { entered: boolean; difference: number }) {
  const tone = !entered ? 'text-muted' : difference === 0 ? 'text-success' : 'text-danger';
  return (
    <p role="status" className={`min-h-5 font-label text-label ${tone}`}>
      {!entered
        ? ''
        : difference === 0
          ? 'Matches'
          : `${difference < 0 ? 'Short' : 'Over'} by ${formatInr(Math.abs(difference))}`}
    </p>
  );
}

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
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('ALL');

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
  const activeFlag = AUDIT_FLAGS.find((flag) => flag.key === auditFilter);
  const filteredAudits = activeFlag
    ? auditEvents.filter((row) => activeFlag.matches(row.action))
    : auditEvents;

  const cashDiff = (Number(countedCash) || 0) - expectedCash;
  const upiDiff = (Number(upiReceived) || 0) - upiApproved;

  const handleConfirmVoid = async (e: FormEvent) => {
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

  const formattedDate = summary
    ? new Date(`${summary.date}T00:00:00Z`).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
    : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <OwnerHeader title="Closeout" detail={formattedDate} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-lg px-md py-lg sm:px-tablet-gutter">
        {loadError && (
          <p role="alert" className="rounded-md bg-danger-tint p-md font-body text-body-sm text-danger">{loadError}</p>
        )}

        <section aria-label="Count the drawer" className="card">
          <div className="grid md:grid-cols-2">
            <div className="flex flex-col gap-md p-md sm:p-lg">
              <h2 className="font-h2 text-h2 text-ink">Cash</h2>
              <dl className="flex flex-col gap-sm font-body text-body-sm text-ink-2">
                <div className="flex items-center justify-between gap-md">
                  <dt><label htmlFor="opening-float">Opening float</label></dt>
                  <dd className="field w-32 px-3">
                    <span className="text-muted">₹</span>
                    <input
                      id="opening-float"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={openingFloatInput}
                      onChange={(e) => { setOpeningFloatInput(e.target.value); setSavedMsg(false); }}
                      className="text-right tabular-nums"
                    />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>Cash approved, {countOrders(cashOrderCount)}</dt>
                  <dd className="tabular-nums">{formatInr(cashApproved)}</dd>
                </div>
                <div className="flex items-baseline justify-between border-t border-hairline pt-sm text-ink">
                  <dt className="font-semibold">Expected in drawer</dt>
                  <dd className="font-h2 text-h2 tabular-nums">{formatInr(expectedCash)}</dd>
                </div>
              </dl>
              <div className="mt-auto flex flex-col gap-xs">
                <label htmlFor="counted-cash" className="font-label text-label text-ink">Counted cash</label>
                <div className="field min-h-14">
                  <span className="text-muted">₹</span>
                  <input
                    id="counted-cash"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={countedCash}
                    onChange={(e) => { setCountedCash(e.target.value); setSavedMsg(false); }}
                    className="font-h2 text-h2 tabular-nums"
                  />
                </div>
                <Difference entered={countedCash !== ''} difference={cashDiff} />
              </div>
            </div>

            <div className="flex flex-col gap-md border-t border-hairline p-md sm:p-lg md:border-l md:border-t-0">
              <h2 className="font-h2 text-h2 text-ink">Counter UPI</h2>
              <dl className="flex items-baseline justify-between font-body text-body-sm text-ink">
                <dt className="font-semibold">UPI approved, {countOrders(upiOrderCount)}</dt>
                <dd className="font-h2 text-h2 tabular-nums">{formatInr(upiApproved)}</dd>
              </dl>
              <div className="mt-auto flex flex-col gap-xs">
                <label htmlFor="upi-received" className="font-label text-label text-ink">
                  UPI received, from your UPI app or soundbox
                </label>
                <div className="field min-h-14">
                  <span className="text-muted">₹</span>
                  <input
                    id="upi-received"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={upiReceived}
                    onChange={(e) => { setUpiReceived(e.target.value); setSavedMsg(false); }}
                    className="font-h2 text-h2 tabular-nums"
                  />
                </div>
                <Difference entered={upiReceived !== ''} difference={upiDiff} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-md border-t border-hairline p-md sm:px-lg">
            <p className="font-body text-body-sm text-muted">
              Stamp rewards today: {formatInr(summary?.rewardsRedeemedInr ?? 0)}, already deducted.
            </p>
            <StateButton
              type="button"
              state={saving ? 'busy' : savedMsg ? 'done' : 'idle'}
              busyLabel="Saving…"
              doneLabel="Closeout saved"
              disabled={!summary || countedCash === '' || upiReceived === ''}
              onClick={() => void handleSaveCloseout()}
              className="btn-lg btn-primary w-full sm:w-auto sm:px-xl"
            >
              Save closeout
            </StateButton>
          </div>
        </section>

        <section className="card">
          <div className="flex flex-wrap items-center gap-sm p-md sm:px-lg">
            <h2 className="mr-auto font-h2 text-h3 text-ink">Audit log</h2>
            {AUDIT_FLAGS.map((flag) => {
              const count = auditEvents.filter((row) => flag.matches(row.action)).length;
              const active = auditFilter === flag.key;
              return (
                <button
                  key={flag.key}
                  type="button"
                  aria-pressed={active}
                  disabled={count === 0}
                  onClick={() => setAuditFilter(active ? 'ALL' : flag.key)}
                  className={`btn min-h-10 rounded-full border px-3 font-medium ${
                    active
                      ? 'border-brand bg-brand text-surface'
                      : count > 0
                        ? 'border-warning/40 bg-warning-tint text-warning'
                        : 'border-hairline text-muted'
                  }`}
                >
                  {flag.label} <span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-y border-hairline">
                  <th className="th px-md sm:px-lg">Time</th>
                  <th className="th pr-md">Staff</th>
                  <th className="th pr-md">Action</th>
                  <th className="th pr-md">Order</th>
                  <th className="th pr-lg text-right">Amount</th>
                  <th className="th pr-md">Detail</th>
                  <th className="th px-md sm:px-lg"><span className="sr-only">Void</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-body text-body-sm text-ink-2">
                {filteredAudits.map((row) => (
                  <tr key={row.id} className={`h-14 ${row.voided ? 'text-muted line-through' : ''}`}>
                    <td className="whitespace-nowrap px-md tabular-nums sm:px-lg">{row.timestamp}</td>
                    <td className="pr-md">{row.staffName}</td>
                    <td className="pr-md font-medium text-ink">{humanize(row.action)}</td>
                    <td className="pr-md tabular-nums">{row.tokenCode}</td>
                    <td className="pr-lg text-right tabular-nums text-ink">
                      {row.amountDeltaInr === 0
                        ? '—'
                        : `${row.amountDeltaInr < 0 ? '−' : ''}${formatInr(Math.abs(row.amountDeltaInr))}`}
                    </td>
                    <td className="pr-md text-muted">
                      {humanize(row.detail) === humanize(row.action) || row.detail === 'REDEEM_REWARD' ? '' : humanize(row.detail)}
                    </td>
                    <td className="px-md text-right sm:px-lg">
                      {!row.voided && (row.action === 'Approve cash' || row.action === 'Approve UPI') && (
                        <button type="button" onClick={() => setVoidTarget(row)} className="btn btn-sm text-danger hover:bg-danger-tint">
                          Void
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <Modal
        open={voidTarget !== null}
        onClose={() => setVoidTarget(null)}
        labelledBy="void-title"
        className="w-full max-w-md rounded-lg p-lg"
      >
        {voidTarget && (
          <form onSubmit={handleConfirmVoid} className="flex flex-col gap-md">
            <div>
              <h2 id="void-title" className="font-h2 text-h2 text-ink">
                Void {voidTarget.tokenCode} for {formatInr(voidTarget.amountDeltaInr)}?
              </h2>
              <p className="mt-xs font-body text-body-sm text-muted">
                Removes any earned stamp and takes {formatInr(voidTarget.amountDeltaInr)} out of today&apos;s total.
              </p>
            </div>
            <label className="flex flex-col gap-xs font-label text-label text-ink">
              Reason
              <input
                type="text"
                required
                autoFocus
                placeholder="For example, tapped twice"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="field"
              />
            </label>
            <div className="flex justify-end gap-sm">
              <button type="button" onClick={() => setVoidTarget(null)} className="btn btn-secondary">Keep approval</button>
              <button type="submit" disabled={!voidReason.trim()} className="btn btn-danger">Void approval</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
