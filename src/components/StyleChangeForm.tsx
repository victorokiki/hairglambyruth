'use client';

import { useActionState, useMemo, useState } from 'react';
import { changeStyle, type StyleState } from '@/app/booking/[id]/actions';
import { addOnsForStyles, bookableList, findBookable, formatCents, MAX_STYLES, priceVisit } from '@/data/services';
import { applyCoupon, type CouponTerms } from '@/lib/coupon-math';
import { field } from '@/lib/forms';

const initial: StyleState = {};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Prices here are only a preview. The server works the total out again from Ruth's list.
export default function StyleChangeForm({
  id,
  bookingKey,
  current,
  currentExtras,
  paidCents,
  coupon,
}: {
  id: string;
  bookingKey: string;
  current: string[];
  currentExtras: string[];
  paidCents: number;
  coupon: CouponTerms | null;
}) {
  const [state, action, pending] = useActionState(changeStyle.bind(null, id, bookingKey), initial);
  const [styles, setStyles] = useState<string[]>(current.length ? current : ['']);
  const [extras, setExtras] = useState<string[]>(currentExtras);
  const options = useMemo(() => bookableList().filter((item) => findBookable(item.id)), []);

  const services = styles.map((style) => findBookable(style)).filter((service) => service !== undefined);
  const offered = addOnsForStyles(services);
  const chosenExtras = extras.filter((name) => offered.some((item) => item.name === name));
  const { total } = priceVisit(services, chosenExtras);
  const newTotal = coupon ? applyCoupon(total * 100, 0, coupon).visitTotal : total * 100;
  const left = Math.max(0, newTotal - paidCents);
  const over = paidCents - newTotal;

  const setStyle = (index: number, value: string) => setStyles(styles.map((style, at) => (at === index ? value : style)));

  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-3">
        {styles.map((style, index) => (
          <div key={index} className="flex items-center gap-2">
            <label className="grid flex-1 gap-2">
              <span className={index ? 'sr-only' : ''}>{index ? `Style ${index + 1}` : 'Style'}</span>
              <select className={field} name="style" value={style} onChange={(event) => setStyle(index, event.target.value)} required={index === 0}>
                <option value="">Choose a style</option>
                {options
                  .filter((option) => option.id === style || !styles.includes(option.id))
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {capital(option.label)}, ${option.price}
                    </option>
                  ))}
              </select>
            </label>
            {styles.length > 1 && (
              <button
                type="button"
                className="btn btn-outline self-end"
                aria-label={`Remove style ${index + 1}`}
                onClick={() => setStyles(styles.filter((_, at) => at !== index))}
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {styles.length < MAX_STYLES && styles.every(Boolean) && (
          <button type="button" className="text-action justify-self-start" onClick={() => setStyles([...styles, ''])}>
            Add another style
          </button>
        )}
      </div>

      {offered.length > 0 && services.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className="mb-2">Extras</legend>
          {offered.map((item) => (
            <label key={item.name} className="flex min-h-11 items-center justify-between gap-3">
              <span className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name="extra"
                  value={item.name}
                  checked={chosenExtras.includes(item.name)}
                  onChange={(event) => setExtras(event.target.checked ? [...extras, item.name] : extras.filter((name) => name !== item.name))}
                />
                {item.name}
              </span>
              <span className="text-soft">+${item.price}</span>
            </label>
          ))}
        </fieldset>
      )}

      {services.length > 0 && (
        <dl className="grid gap-2 border-t border-ink/18 pt-4" aria-live="polite">
          <div className="flex justify-between gap-4">
            <dt className="text-soft">New visit total{coupon ? ` (with ${coupon.code})` : ''}</dt>
            <dd>{formatCents(newTotal)} CAD</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Paid so far</dt>
            <dd>{formatCents(paidCents)} CAD</dd>
          </div>
          <div className="flex justify-between gap-4 font-semibold">
            <dt>Left to pay</dt>
            <dd>{formatCents(left)} CAD</dd>
          </div>
          {over > 0 && (
            <p className="text-[0.9375rem] text-soft">
              You’ve paid {formatCents(over)} more than this style costs. Deposits aren’t refunded, so nothing more is due.
            </p>
          )}
        </dl>
      )}

      {state.error && (
        <p role="alert" className="font-medium text-alert">
          {state.error}
        </p>
      )}
      <button className="btn justify-self-start" type="submit" disabled={pending || services.length === 0}>
        {pending ? 'Saving…' : 'Save new style'}
      </button>
    </form>
  );
}
