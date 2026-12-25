'use client';

import { ChevronDown, Mail, MessageSquare, UserRound, type LucideIcon } from 'lucide-react';
import { Icon as UiIcon } from '@/components/icons';

import { useState, type FormEvent } from 'react';
import { countries } from '@/data/countries';
import { site } from '@/data/site';
import { formError } from '@/lib/forms';

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'invalid';

const box =
  'flex w-full items-center gap-3 rounded-2xl border border-ink/25 bg-field px-4 transition-colors focus-within:border-ink hover:border-ink/45';
const input = 'w-full min-w-0 flex-1 bg-transparent py-[0.95rem] text-ink outline-none placeholder:text-soft';

function Icon({ icon }: { icon: LucideIcon }) {
  return <UiIcon icon={icon} size="content" className="text-soft" />;
}

export default function ContactForm() {
  const [status, setStatus] = useState<Status>('idle');
  const [country, setCountry] = useState(countries[0]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const number = String(data.get('phoneNumber') ?? '').trim();
    data.set('phone', number ? `${country.dial} ${number}` : '');
    data.delete('phoneNumber');
    setStatus('sending');
    try {
      const response = await fetch('/api/contact/', { method: 'POST', body: data });
      if (response.status === 400) return setStatus('invalid');
      if (!response.ok) return setStatus('failed');
      form.reset();
      setStatus('sent');
    } catch {
      setStatus('failed');
    }
  }

  if (status === 'sent') {
    return (
      <div className="glass glass-dim glass-pad" role="status">
        <h2 className="text-[1.5rem]">Message sent</h2>
        <p className="mt-2">{site.owner} will reply to the email address you gave.</p>
        <button className="btn btn-outline mt-5" type="button" onClick={() => setStatus('idle')}>
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className="glass glass-dim glass-pad grid content-start gap-3" onSubmit={submit}>
      <h2 className="mb-2 text-[1.5rem]">Send a message</h2>

      <label className={box}>
        <span className="sr-only">Name</span>
        <Icon icon={UserRound} />
        <input className={input} name="name" autoComplete="name" placeholder="Name" maxLength={170} required />
      </label>

      <label className={box}>
        <span className="sr-only">Email</span>
        <Icon icon={Mail} />
        <input className={input} type="email" name="email" autoComplete="email" placeholder="Email" maxLength={255} required />
      </label>

      <div className={box}>
        <label className="relative flex flex-none items-center gap-1.5">
          <span className="sr-only">Country code</span>
          <span className="text-[1.375rem] leading-none" aria-hidden="true">
            {country.flag}
          </span>
          <UiIcon icon={ChevronDown} size="status" className="text-soft" />
          <select
            className="absolute inset-0 cursor-pointer opacity-0"
            value={country.code}
            onChange={(event) => setCountry(countries.find((item) => item.code === event.target.value) ?? countries[0])}
          >
            {countries.map((item) => (
              <option key={item.code} value={item.code}>
                {item.flag} {item.name} ({item.dial})
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="text-ink" aria-hidden="true">
            {country.dial}
          </span>
          <span className="sr-only">Phone number (optional)</span>
          <input className={input} type="tel" name="phoneNumber" autoComplete="tel-national" placeholder="Phone (optional)" maxLength={20} />
        </label>
      </div>

      <label className={`${box} items-start`}>
        <span className="sr-only">Message</span>
        <span className="pt-[1.05rem]">
          <Icon icon={MessageSquare} />
        </span>
        <textarea className={`${input} resize-y`} name="message" rows={5} placeholder="Message" maxLength={3000} required />
      </label>

      {/* Hidden from people. Bots fill it in, and the server ignores anything that does. */}
      <input className="hidden" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {status === 'invalid' && (
        <p role="alert" className={formError}>
          Please check your name, email, phone and message.
        </p>
      )}
      {status === 'failed' && (
        <p role="alert" className={formError}>
          Your message wasn&rsquo;t sent. Please try again, or message {site.owner} on <a href={site.instagram}>Instagram</a>.
        </p>
      )}
      <div className="mt-2">
        <button className="btn" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  );
}
