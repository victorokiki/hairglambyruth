'use client';

import { site } from '@/data/site';
import { useRef, useState } from 'react';
import ConfirmSheet from '@/components/admin/ConfirmSheet';
import { field } from '@/lib/forms';

// Quick starts for the questions Ruth gets most. She edits them before sending.
const QUICK = [
  { label: 'Book online', text: `Thanks for your message! You can see my open times and book here: ${site.url}/appointments/` },
  { label: 'Deposit', text: `A ${site.depositPercent}% deposit holds your time. It comes off your total, and the rest is paid at your appointment.` },
  { label: 'Prices', text: `All my styles and prices are here: ${site.url}/services/` },
];

export default function ReplyForm({ action, name }: { action: (form: FormData) => Promise<void>; name: string }) {
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  return (
    <form
      className="grid gap-3"
      action={action}
      onSubmit={() => {
        setAsking(false);
        setSending(true);
      }}
    >
      <div className="flex flex-wrap gap-2" aria-label="Quick starts">
        {QUICK.map((item) => (
          <button
            key={item.label}
            className="pill cursor-pointer !py-1.5"
            type="button"
            onClick={() => {
              setBody((current) => (current.trim() ? `${current.trim()}\n\n${item.text}` : item.text));
              box.current?.focus();
            }}
          >
            + {item.label}
          </button>
        ))}
      </div>
      <label className="grid gap-2">
        <span className="sr-only">Your reply</span>
        <textarea
          ref={box}
          className={field}
          name="body"
          rows={6}
          maxLength={5000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={`Hi ${name.split(' ')[0]}, thanks for getting in touch`}
          required
        />
      </label>
      <p>
        {/* An email can't be unsent, so this asks first instead of offering an undo. */}
        <button className="btn" type="button" disabled={sending || !body.trim()} onClick={() => setAsking(true)}>
          {sending ? 'Sending…' : 'Send reply'}
        </button>
      </p>
      <ConfirmSheet open={asking} onClose={() => setAsking(false)} title={`Send this reply to ${name}?`} confirmLabel="Send" />
    </form>
  );
}
