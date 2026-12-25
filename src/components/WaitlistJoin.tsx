'use client';

import { type MouseEvent, useState } from 'react';
import { formatDay } from '@/lib/schedule-time';

const PARTS = [
  ['any', 'Any time'],
  ['morning', 'Morning'],
  ['afternoon', 'Afternoon'],
  ['evening', 'Evening'],
] as const;

const problems: Record<string, string> = {
  details: 'Fill in your name, email and phone under Your details first.',
  open: 'A time just opened on this day. Refresh the page to book it.',
  closed: 'This day can’t be joined any more. Choose another day.',
  changed: 'Your cart changed. Refresh the page and try again.',
  unavailable: 'We couldn’t add you right now. Please try again.',
};

// Shown under the calendar when a client picks a full day. It uses the details they typed in the cart,
// so there's no second form to fill in.
export default function WaitlistJoin({ day, styles, addOns }: { day: string; styles: string[]; addOns: string[] }) {
  const [part, setPart] = useState<(typeof PARTS)[number][0]>('any');
  const [state, setState] = useState<{ joined?: { id: string; day: string }; error?: string; busy?: boolean }>({});
  const joined = state.joined?.day === day ? state.joined : undefined;

  const join = async (event: MouseEvent<HTMLButtonElement>) => {
    const form = event.currentTarget.form;
    const input = (name: string) => {
      const element = form?.elements.namedItem(name);
      return element instanceof HTMLInputElement ? element : null;
    };
    const details = {
      firstName: input('firstName')?.value.trim() ?? '',
      lastName: input('lastName')?.value.trim() ?? '',
      email: input('email')?.value.trim() ?? '',
      phone: input('phone')?.value.trim() ?? '',
    };
    const empty = (['firstName', 'lastName', 'email', 'phone'] as const).find((name) => !details[name]);
    if (empty) {
      setState({ error: problems.details });
      // The phone's own field is hidden, so the number box next to it gets focus instead.
      const target = empty === 'phone' ? form?.querySelector<HTMLInputElement>('input[type="tel"]') : input(empty);
      target?.focus();
      return;
    }
    setState({ busy: true });
    try {
      const response = await fetch('/api/waitlist/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, part, cart: { styles, addOns }, ...details }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setState({ error: problems[data.error] ?? problems.unavailable });
      else setState({ joined: { id: data.id, day } });
    } catch {
      setState({ error: problems.unavailable });
    }
  };

  const undo = async () => {
    if (!joined) return;
    setState({ busy: true });
    try {
      const response = await fetch('/api/waitlist/', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: joined.id }),
      });
      setState(response.ok ? {} : { joined, error: problems.unavailable });
    } catch {
      setState({ joined, error: problems.unavailable });
    }
  };

  if (joined) {
    return (
      <div className="mt-3 rounded-2xl border border-ink/12 p-4" role="status">
        <p className="font-medium">You&rsquo;re on the waitlist for {formatDay(`${day}T00:00`)}.</p>
        <p className="mt-1 text-[0.9375rem] text-soft">If a time opens, we&rsquo;ll email you and hold it for you for 2 hours.</p>
        <button className="btn btn-outline btn-sm mt-3" type="button" onClick={undo} disabled={state.busy}>
          Undo
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-ink/12 p-4">
      <p className="font-medium">This day is full</p>
      <p className="mt-1 text-[0.9375rem] text-soft">Join the waitlist and we&rsquo;ll email you if a time opens.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Which part of the day">
        {PARTS.map(([value, label]) => (
          <button key={value} type="button" className="time-chip" aria-pressed={part === value} onClick={() => setPart(value)}>
            {label}
          </button>
        ))}
      </div>
      {state.error && (
        <p role="alert" className="mt-3 text-[0.9375rem] font-medium text-alert">
          {state.error}
        </p>
      )}
      <button className="btn mt-3 w-full sm:w-auto" type="button" onClick={join} disabled={state.busy}>
        {state.busy ? 'Joining…' : 'Join the waitlist'}
      </button>
    </div>
  );
}
