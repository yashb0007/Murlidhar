'use client';

import { X } from 'lucide-react';
import { Modal } from '@/frontend/components/ui/Modal';
import { PinEntry } from '@/frontend/features/counter/PinEntry';

interface PinGateModalProps {
  open: boolean;
  onClose: () => void;
}

export function PinGateModal({ open, onClose }: PinGateModalProps) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="pin-title" className="w-full max-w-sm rounded-lg p-lg">
      <div className="mb-lg flex items-start justify-between gap-md">
        <div>
          <h2 id="pin-title" className="font-h2 text-h2 text-ink">Who&apos;s on the counter?</h2>
          <p className="mt-xs font-body text-body-sm text-muted">Your PIN puts your name on every approval.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close sign in" className="icon-btn -mr-3 -mt-3">
          <X className="h-5 w-5" />
        </button>
      </div>
      <PinEntry onSuccess={onClose} />
    </Modal>
  );
}
