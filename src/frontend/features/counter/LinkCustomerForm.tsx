'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useMurlidhar } from '@/frontend/state/murlidhar-store';
import { PhoneField } from '@/frontend/components/ui/PhoneField';
import { StateButton } from '@/frontend/components/ui/StateButton';

interface LinkCustomerFormProps {
  orderId: string;
  phoneLast4?: string | null;
  contactPhoneLast4?: string | null;
}

/** Attaches the phone a customer confirms or gives in person, so the order can earn or redeem stamps. */
export function LinkCustomerForm({ orderId, phoneLast4, contactPhoneLast4 }: LinkCustomerFormProps) {
  const { linkOrderCustomer } = useMurlidhar();
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (newPhone?: string) => {
    if (saving) return;
    setSaving(true);
    try {
      if (await linkOrderCustomer(orderId, newPhone)) {
        setPhone('');
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  if (phoneLast4 && !editing) {
    return (
      <div className="flex items-center gap-sm font-body text-body-sm text-ink">
        <Check className="pop h-5 w-5 text-success" />
        <span>Loyalty phone ending {phoneLast4}</span>
        <button type="button" onClick={() => setEditing(true)} className="link ml-auto min-h-tap">
          Change number
        </button>
      </div>
    );
  }

  if (contactPhoneLast4 && !editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-md gap-y-sm">
        <p className="font-body text-body-sm text-ink">
          For stamps, ask for the last 4 digits of their number.
          <br />
          They should say <strong className="tabular-nums">{contactPhoneLast4}</strong>.
        </p>
        <div className="flex flex-wrap items-center gap-md">
          <StateButton type="button" state={saving ? 'busy' : 'idle'} busyLabel="Linking…" onClick={() => void save()} className="btn-secondary">
            Matches, link number
          </StateButton>
          <button type="button" disabled={saving} onClick={() => setEditing(true)} className="link min-h-tap">
            Use another number
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save(phone);
      }}
      className="grid grid-cols-[1fr_auto] gap-x-sm"
    >
      <PhoneField
        id="loyalty-phone"
        label="Customer mobile"
        value={phone}
        onChange={setPhone}
        disabled={saving}
        hint="Optional, for loyalty stamps"
      />
      <StateButton type="submit" state={saving ? 'busy' : 'idle'} busyLabel="Adding…" disabled={phone.length !== 10} className="btn-secondary mt-[21px] self-start">
        Add
      </StateButton>
    </form>
  );
}
