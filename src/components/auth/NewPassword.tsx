'use client';

import { useEffect, useRef, useState } from 'react';
import { field, fieldLabel } from '@/lib/forms';

export const MIN_PASSWORD = 10;

const hint = 'flex items-center gap-1.5 text-[0.9375rem] font-normal';

function Tick() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

// A password typed twice, with a live hint for its length and whether the two match. One Show button
// reveals both, so people on a phone can check what they typed. The browser won't submit until they match.
export default function NewPassword({ label = 'Password' }: { label?: string }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [shown, setShown] = useState(false);
  const type = shown ? 'text' : 'password';
  const left = MIN_PASSWORD - password.length;
  const matches = again.length > 0 && again === password;
  const againInput = useRef<HTMLInputElement>(null);

  // Kept in step with both boxes, so changing either one updates whether the form can be sent.
  useEffect(() => {
    againInput.current?.setCustomValidity(again === password ? '' : 'The passwords don’t match.');
  }, [again, password]);

  return (
    <>
      <div className={fieldLabel}>
        <label htmlFor="new-password">{label}</label>
        <div className="relative">
          <input
            id="new-password"
            className={`${field} pr-20`}
            type={type}
            name="password"
            autoComplete="new-password"
            placeholder={`At least ${MIN_PASSWORD} characters`}
            minLength={MIN_PASSWORD}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby="password-length"
            required
          />
          <button
            className="absolute inset-y-0 right-0 min-w-16 cursor-pointer rounded-r-xl px-3 text-[0.9375rem] font-medium underline underline-offset-[0.18em]"
            type="button"
            aria-pressed={shown}
            aria-label={shown ? 'Hide passwords' : 'Show passwords'}
            onClick={() => setShown((value) => !value)}
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        </div>
        <span id="password-length" className={hint} aria-live="polite">
          {password.length === 0 ? (
            `At least ${MIN_PASSWORD} characters.`
          ) : left > 0 ? (
            `${left} more character${left === 1 ? '' : 's'} needed.`
          ) : (
            <>
              <Tick /> Long enough.
            </>
          )}
        </span>
      </div>
      <div className={fieldLabel}>
        <label htmlFor="password-again">Type it again</label>
        <input
          id="password-again"
          className={field}
          type={type}
          name="passwordAgain"
          autoComplete="new-password"
          placeholder="The same password"
          value={again}
          ref={againInput}
          onChange={(event) => setAgain(event.target.value)}
          aria-describedby="password-match"
          aria-invalid={again.length > 0 && !matches}
          required
        />
        <span id="password-match" className={`${hint} ${again.length > 0 && !matches ? 'text-alert' : ''}`} aria-live="polite">
          {again.length === 0 ? (
            ''
          ) : matches ? (
            <>
              <Tick /> Passwords match.
            </>
          ) : (
            'The passwords don’t match yet.'
          )}
        </span>
      </div>
    </>
  );
}

export const passwordsMatch = (form: FormData) => form.get('password') === form.get('passwordAgain');
