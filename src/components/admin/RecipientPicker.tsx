'use client';

import { useState } from 'react';
import ConfirmSheet from '@/components/admin/ConfirmSheet';
import { field, fieldLabel } from '@/lib/forms';

type Recipient = { email: string; name: string; visits: number; optedOut: boolean; emailed: boolean; vip?: boolean };

const row = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2';

// Ruth ticks who gets the email. Anyone who unsubscribed can't be ticked.
export default function RecipientPicker({ people, preselected }: { people: Recipient[]; preselected: string[] }) {
  const [chosen, setChosen] = useState<string[]>(preselected.filter((email) => people.some((p) => p.email === email && !p.optedOut)));
  const [search, setSearch] = useState('');
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const count = `${chosen.length} ${chosen.length === 1 ? 'person' : 'people'}`;

  const query = search.trim().toLowerCase();
  const shown = query ? people.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(query)) : people;
  const allowed = shown.filter((person) => !person.optedOut).map((person) => person.email);
  const toggle = (email: string) => setChosen((list) => (list.includes(email) ? list.filter((item) => item !== email) : [...list, email]));

  return (
    <div className="grid gap-4">
      <label className={fieldLabel}>
        Find a client
        <input className={field} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or email" />
      </label>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <p className="font-medium" aria-live="polite">
          {chosen.length === 0 ? 'Nobody chosen yet.' : `${chosen.length} chosen.`}
        </p>
        <button className="text-action" type="button" onClick={() => setChosen((list) => [...new Set([...list, ...allowed])])}>
          {query ? 'Choose everyone shown' : 'Choose everyone'}
        </button>
        {people.some((person) => person.vip && !person.optedOut) && (
          <button
            className="btn btn-outline btn-sm"
            type="button"
            onClick={() => setChosen((list) => [...new Set([...list, ...people.filter((p) => p.vip && !p.optedOut).map((p) => p.email)])])}
          >
            Choose VIP clients ({people.filter((p) => p.vip && !p.optedOut).length})
          </button>
        )}
        {chosen.length > 0 && (
          <button className="text-action" type="button" onClick={() => setChosen([])}>
            Clear
          </button>
        )}
      </div>
      <ul className="grid max-h-[26rem] gap-1 overflow-y-auto overscroll-contain no-scrollbar rounded-xl border border-ink/18 p-2">
        {shown.map((person) => (
          <li key={person.email}>
            <label className={`${row} ${person.optedOut ? 'cursor-not-allowed opacity-55' : ''}`}>
              <input
                type="checkbox"
                name="emails"
                value={person.email}
                checked={chosen.includes(person.email)}
                disabled={person.optedOut}
                onChange={() => toggle(person.email)}
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-medium">{person.name}</span> {person.vip && <span className="vip-pill">VIP</span>}{' '}
                <span className="text-soft">{person.email}</span>
              </span>
              <span className="ml-auto shrink-0 text-right text-[0.875rem] text-soft">
                {person.optedOut ? 'Unsubscribed' : person.emailed ? 'Already emailed' : person.visits === 1 ? '1 visit' : `${person.visits} visits`}
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="px-2 py-2 text-soft">No client matches that.</li>}
      </ul>
      {/* Chosen people hidden by the search still go with the form. */}
      {chosen
        .filter((email) => !shown.some((person) => person.email === email))
        .map((email) => (
          <input key={email} type="hidden" name="emails" value={email} />
        ))}
      <label className={fieldLabel}>
        Your message
        <textarea
          className={field}
          name="message"
          rows={4}
          maxLength={600}
          placeholder="Thank you for coming to see me this year"
          defaultValue=""
        />
        <span className="text-sm text-soft">Optional. The code and a booking link are added.</span>
      </label>
      <p>
        {/* An email can't be unsent, so this one asks first instead of offering an undo. */}
        <button className="btn" type="button" disabled={chosen.length === 0 || sending} onClick={() => setAsking(true)}>
          {sending ? 'Sending…' : chosen.length ? `Email ${count}` : 'Choose who to email'}
        </button>
      </p>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        title={`Email this coupon to ${count}?`}
        detail="Emails can’t be unsent."
        confirmLabel="Send"
        onConfirm={() => setSending(true)}
      />
    </div>
  );
}
