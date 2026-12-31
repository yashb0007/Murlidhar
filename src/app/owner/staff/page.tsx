'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '@/frontend/components/ui/Modal';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';

export default function OwnerStaffPage() {
  const { staffUsers, toggleStaffActive, resetStaffPin } = useMurlidhar();
  const [pinTargetId, setPinTargetId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');

  const handleSavePin = (e: FormEvent) => {
    e.preventDefault();
    if (!pinTargetId || newPin.length !== 4) return;
    resetStaffPin(pinTargetId, newPin);
    setPinTargetId(null);
    setNewPin('');
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <OwnerHeader title="Staff" />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-lg px-md py-lg sm:px-tablet-gutter">
        <section className="card relative overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-hairline">
                <th className="th px-md sm:px-lg">Name</th>
                <th className="th">Role</th>
                <th className="th">Status</th>
                <th className="th">Last approval</th>
                <th className="th px-md sm:px-lg"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-body text-body-sm text-ink-2">
              {staffUsers.map((s) => (
                <tr key={s.id}>
                  <td className="px-md py-3 font-medium text-ink sm:px-lg">{s.name}</td>
                  <td className="py-3">{s.role === 'OWNER' ? 'Owner' : 'Cashier'}</td>
                  <td className={`py-3 font-medium ${s.status === 'Active' ? 'text-success' : 'text-muted'}`}>{s.status}</td>
                  <td className="py-3">{s.lastApproval || '—'}</td>
                  <td className="px-md py-3 sm:px-lg">
                    <div className="flex justify-end gap-sm">
                      {s.role === 'CASHIER' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinTargetId(s.id);
                            setNewPin('');
                          }}
                          className="btn btn-sm btn-secondary"
                        >
                          Reset PIN
                        </button>
                      )}
                      <button type="button" onClick={() => toggleStaffActive(s.id)} className="btn btn-sm btn-secondary text-ink-2">
                        {s.status === 'Inactive' ? 'Activate' : 'Deactivate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>

      <Modal
        open={pinTargetId !== null}
        onClose={() => setPinTargetId(null)}
        labelledBy="set-pin-title"
        className="w-full max-w-xs rounded-lg p-lg"
      >
        <form onSubmit={handleSavePin} className="flex flex-col gap-md">
          <h2 id="set-pin-title" className="font-h2 text-h2 text-ink">
            New PIN for {staffUsers.find((s) => s.id === pinTargetId)?.name}
          </h2>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            required
            autoFocus
            aria-label="4-digit PIN"
            placeholder="4 digits"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="field text-center tabular-nums"
          />
          <div className="flex justify-end gap-sm">
            <button type="button" onClick={() => setPinTargetId(null)} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={newPin.length !== 4} className="btn btn-primary">Save PIN</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
