'use client';

import React, { useState } from 'react';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

export default function OwnerStaffPage() {
  const { staffUsers, toggleStaffActive, resetStaffPin } = useMurlidhar();
  const [pinTargetId, setPinTargetId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTargetId || newPin.length !== 4) return;
    resetStaffPin(pinTargetId, newPin);
    setPinTargetId(null);
    setNewPin('');
  };

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col pb-xl">
      <OwnerHeader title="Staff & PINs" />

      <main className="flex-1 max-w-7xl w-full mx-auto p-tablet-gutter flex flex-col gap-md">
        <section className="bg-surface border border-hairline rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b-2 border-ink font-mono text-[12px] text-muted">
                  <th className="py-sm px-lg">Name</th>
                  <th className="py-sm px-md">Role</th>
                  <th className="py-sm px-md">Status</th>
                  <th className="py-sm px-md">Last approval</th>
                  <th className="py-sm px-lg text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-body text-body-sm">
                {staffUsers.map((s) => (
                  <tr key={s.id}>
                    <td className="py-md px-lg font-medium text-ink">{s.name}</td>
                    <td className="py-md px-md text-muted">{s.role}</td>
                    <td className="py-md px-md">
                      {s.status === 'Active' ? (
                        <span className="px-sm py-xs rounded-full bg-success-tint text-success font-label text-[12px]">
                          Active
                        </span>
                      ) : (
                        <span className="px-sm py-xs rounded-full bg-surface-2 text-muted font-label text-[12px]">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-md px-md text-muted">{s.lastApproval || '—'}</td>
                    <td className="py-md px-lg text-right">
                      <div className="inline-flex items-center gap-xs">
                        {s.role === 'CASHIER' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPinTargetId(s.id);
                              setNewPin('');
                            }}
                            className="px-sm py-1.5 rounded border border-hairline text-ink font-label text-[12px]"
                          >
                            Reset PIN
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleStaffActive(s.id)}
                          className="px-sm py-1.5 rounded border border-hairline text-muted font-label text-[12px]"
                        >
                          {s.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {pinTargetId && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSavePin}
            className="w-full max-w-xs bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md"
          >
            <h2 className="font-h2 text-h2 text-ink">Set 4-digit PIN</h2>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              required
              placeholder="4 digits"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="min-h-tap rounded-md bg-surface-2 border border-hairline px-md font-mono text-h2 text-center tracking-widest"
            />
            <div className="flex justify-end gap-sm">
              <button
                type="button"
                onClick={() => setPinTargetId(null)}
                className="min-h-tap px-md rounded-md border border-hairline font-label text-label"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={newPin.length !== 4}
                className="min-h-tap px-md rounded-md bg-action text-surface font-label text-label disabled:opacity-50"
              >
                Save PIN
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
