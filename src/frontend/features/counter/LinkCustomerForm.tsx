'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { StateButton } from '@/frontend/components/ui/StateButton';

interface LinkCustomerFormProps {
  orderId: string;
  customerName?: string | null;
  phoneLast4?: string | null;
  contactPhoneLast4?: string | null;
}

/** Shows whose account an order counts for, and lets staff correct the number. */
export function LinkCustomerForm({ orderId, customerName, phoneLast4, contactPhoneLast4 }: LinkCustomerFormProps) {
  const { linkOrderCustomer } = useMurlidhar();
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (await linkOrderCustomer(orderId, phone)) {
        setPhone('');
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex items-center justify-between gap-md font-body text-body-sm text-ink">
        {phoneLast4 ? (
          <p className="flex min-w-0 items-center gap-sm">
            <Check className="pop h-5 w-5 shrink-0 text-success" />
            <span className="min-w-0 break-words">
              <strong className="font-semibold">{customerName}</strong>, account ending {phoneLast4}
            </span>
          </p>
        ) : (
          <p className="text-muted">
            {contactPhoneLast4 ? `No account for the number ending ${contactPhoneLast4}, so no stamp.` : 'No account, so no stamp.'}
          </p>
        )}
        <button type="button" onClick={() => setEditing(true)} className="link min-h-tap shrink-0">
          {phoneLast4 ? 'Change' : 'Add account'}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="grid grid-cols-[1fr_auto_auto] gap-x-sm"
    >
      <PhoneField
        id="loyalty-phone"
        label="Number on their account"
        value={phone}
        onChange={setPhone}
        disabled={saving}
        hint="No account? They can create one from the menu."
      />
      <StateButton type="submit" state={saving ? 'busy' : 'idle'} busyLabel="Adding…" disabled={phone.length !== 10} className="btn-secondary mt-[21px] self-start">
        Add
      </StateButton>
      <button type="button" disabled={saving} onClick={() => setEditing(false)} className="btn mt-[21px] self-start text-ink-2 hover:bg-surface-2">
        Cancel
      </button>
    </form>
  );
}
