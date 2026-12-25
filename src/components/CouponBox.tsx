'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type CouponTerms, normalizeCode } from '@/lib/coupon-math';
import { field } from '@/lib/forms';

export type AppliedCoupon = CouponTerms & { label: string };

// A code from the offer bar is remembered here, so it's waiting in the cart.
export const SAVED_CODE_KEY = 'hairglam-coupon';

export function saveCode(code: string | null) {
  try {
    if (code) localStorage.setItem(SAVED_CODE_KEY, code);
    else localStorage.removeItem(SAVED_CODE_KEY);
  } catch {
    // Private browsing can block storage. The code can still be typed.
  }
}

function savedCode() {
  try {
    return localStorage.getItem(SAVED_CODE_KEY) ?? '';
  } catch {
    return '';
  }
}

// The "Have a code?" box. It checks the code with the email typed in Your details, and checks again
// whenever that email changes, because some codes are only for certain clients.
export default function CouponBox({
  applied,
  onChange,
  email,
  startCode,
}: {
  applied: AppliedCoupon | null;
  onChange: (coupon: AppliedCoupon | null) => void;
  email: string;
  startCode?: string;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  // The code just removed, so Undo can put it straight back.
  const [removed, setRemoved] = useState<AppliedCoupon | null>(null);
  const tried = useRef<string | null>(null);

  const check = useCallback(
    async (raw: string) => {
      const wanted = normalizeCode(raw);
      if (!wanted) return;
      setChecking(true);
      setError('');
      try {
        const response = await fetch('/api/coupon/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: wanted, email }),
        });
        const data = await response.json();
        if (data.error) {
          onChange(null);
          setError(data.error);
          // Kept for later when it's about the email, so fixing the email tries the code again.
          saveCode(data.problem === 'need-email' || data.problem === 'not-yours' ? wanted : null);
        } else {
          onChange(data);
          setCode('');
          setRemoved(null);
          saveCode(data.code);
        }
      } catch {
        setError('We couldn’t check that code right now. Please try again.');
      } finally {
        setChecking(false);
      }
    },
    [email, onChange],
  );

  // A code from the link or offer bar is tried once on arrival, and again when the email changes.
  useEffect(() => {
    const waiting = applied?.code ?? (code.trim() || startCode || savedCode());
    if (!waiting) return;
    const key = `${waiting}|${email}`;
    if (tried.current === key) return;
    tried.current = key;
    if (!applied) setCode(waiting);
    void check(waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email]);

  if (applied) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-ink/30 px-4 py-3">
        <p>
          <b>{applied.code}</b> applied: {applied.label}
        </p>
        <button
          className="inline-flex min-h-11 cursor-pointer items-center underline"
          type="button"
          onClick={() => {
            setRemoved(applied);
            onChange(null);
            saveCode(null);
            tried.current = null;
          }}
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      {removed && (
        <p role="status" className="flex flex-wrap items-center gap-x-3">
          Removed {removed.code}.
          <button
            className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-[0.18em]"
            type="button"
            onClick={() => {
              onChange(removed);
              saveCode(removed.code);
              tried.current = `${removed.code}|${email}`;
              setRemoved(null);
            }}
          >
            Undo
          </button>
        </p>
      )}
      <label htmlFor="coupon-code" className="font-normal">
        Have a code?
      </label>
      <div className="flex gap-2">
        <input
          id="coupon-code"
          className={`${field} min-w-0 uppercase placeholder:normal-case`}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            // Enter applies the code instead of sending the whole cart to payment.
            if (event.key === 'Enter') {
              event.preventDefault();
              void check(code);
            }
          }}
          placeholder="For example CHRISTMAS15"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          aria-describedby={error ? 'coupon-error' : undefined}
        />
        <button className="btn btn-outline shrink-0" type="button" disabled={!code.trim() || checking} onClick={() => void check(code)}>
          {checking ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p id="coupon-error" role="alert" className="text-[0.9375rem] font-medium text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
