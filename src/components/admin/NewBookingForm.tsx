'use client';

import { useMemo, useState } from 'react';
import { createBooking } from '@/app/admin/schedule/actions';
import PhoneInput from '@/components/PhoneInput';
import { field, fieldLabel } from '@/lib/forms';

type Style = { id: string; label: string; price: number };
type Extra = { name: string; price: number };

// The total starts at the listed price and extras, and Ruth can change it for anything agreed by message.
export default function NewBookingForm({
  styles,
  extras,
  prefill,
}: {
  styles: Style[];
  extras: Extra[];
  prefill: { name: string; email: string; phone: string };
}) {
  const [styleId, setStyleId] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [total, setTotal] = useState('');
  const [deposit, setDeposit] = useState('0');
  const [emailed, setEmailed] = useState(Boolean(prefill.email));
  const listed = useMemo(() => {
    const style = styles.find((item) => item.id === styleId);
    return style ? style.price + extras.filter((extra) => picked.includes(extra.name)).reduce((sum, extra) => sum + extra.price, 0) : null;
  }, [styleId, picked, styles, extras]);

  const choose = (id: string, nextPicked = picked) => {
    setStyleId(id);
    const style = styles.find((item) => item.id === id);
    if (style) setTotal(String(style.price + extras.filter((extra) => nextPicked.includes(extra.name)).reduce((sum, extra) => sum + extra.price, 0)));
  };

  return (
    <form className="grid gap-5" action={createBooking}>
      <fieldset className="glass glass-dim glass-pad grid gap-4">
        <legend className="sr-only">Client</legend>
        <h2 className="admin-h2">Client</h2>
        <label className={fieldLabel}>
          Name
          <input className={field} name="name" defaultValue={prefill.name} maxLength={170} placeholder="Tasha Brown" required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={fieldLabel}>
            Email
            <input className={field} type="email" name="email" defaultValue={prefill.email} maxLength={255} placeholder="tasha@example.com" required />
          </label>
          <div className={fieldLabel}>
            <span>Phone</span>
            <PhoneInput defaultValue={prefill.phone} />
          </div>
        </div>
      </fieldset>

      <fieldset className="glass glass-dim glass-pad grid gap-4">
        <legend className="sr-only">Appointment</legend>
        <h2 className="admin-h2">Appointment</h2>
        <label className={fieldLabel}>
          Style
          <select className={field} name="style" value={styleId} onChange={(event) => choose(event.target.value)}>
            <option value="">Choose a style</option>
            {styles.map((style) => (
              <option key={style.id} value={style.id}>
                {style.label.charAt(0).toUpperCase() + style.label.slice(1)}, ${style.price}
              </option>
            ))}
          </select>
        </label>
        <label className={fieldLabel}>
          Or describe it (optional)
          <input className={field} name="customStyle" maxLength={200} placeholder="Knotless braids with curly ends" />
        </label>
        {styleId && (
          <fieldset className="grid gap-1">
            <legend className="mb-1">Extras</legend>
            {extras.map((extra) => (
              <label key={extra.name} className="choice">
                <input
                  type="checkbox"
                  name="addOns"
                  value={extra.name}
                  checked={picked.includes(extra.name)}
                  onChange={() => {
                    const next = picked.includes(extra.name) ? picked.filter((name) => name !== extra.name) : [...picked, extra.name];
                    setPicked(next);
                    choose(styleId, next);
                  }}
                />
                <span>{extra.name}</span>
                <span className="ml-auto text-soft">+${extra.price}</span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={fieldLabel}>
            Date
            <input className={field} type="date" name="date" required />
          </label>
          <label className={fieldLabel}>
            Time
            <input className={field} type="time" name="time" step={900} defaultValue="09:00" required />
          </label>
        </div>
        <p className="-mt-2 text-sm text-soft">Any free time, even outside your hours.</p>
        <label className={fieldLabel}>
          Notes (optional)
          <textarea className={field} name="notes" rows={2} maxLength={1000} placeholder="Booked by Instagram message" />
        </label>
      </fieldset>

      <fieldset className="glass glass-dim glass-pad grid gap-4">
        <legend className="sr-only">Payment</legend>
        <h2 className="admin-h2">Payment</h2>
        <label className={fieldLabel}>
          Total price ($)
          <input
            className={field}
            type="number"
            name="total"
            min={0}
            step={0.01}
            inputMode="decimal"
            value={total}
            onChange={(event) => setTotal(event.target.value)}
            placeholder="180"
            required
          />
          {listed !== null && Number(total) !== listed && <span className="text-sm text-soft">Listed price: ${listed}</span>}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={fieldLabel}>
            Deposit already taken ($)
            <input
              className={field}
              type="number"
              name="deposit"
              min={0}
              step={0.01}
              inputMode="decimal"
              value={deposit}
              onChange={(event) => setDeposit(event.target.value)}
            />
          </label>
          <label className={fieldLabel}>
            How they paid it
            <select className={field} name="depositMethod" defaultValue="e-transfer" disabled={!Number(deposit)}>
              <option value="e-transfer">E-transfer</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
          </label>
        </div>
      </fieldset>

      <label className="choice">
        <input className="switch" type="checkbox" role="switch" name="emailClient" checked={emailed} onChange={(event) => setEmailed(event.target.checked)} />
        <span>Email the client a confirmation</span>
      </label>
      <p>
        <button className="btn" type="submit">
          Book it
        </button>
      </p>
    </form>
  );
}
