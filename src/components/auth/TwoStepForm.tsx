'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth-client';
import { field, fieldLabel, formError } from '@/lib/forms';

// The second step of logging in: a code from the authenticator app, or a backup code.
export default function TwoStepForm() {
  const router = useRouter();
  const [backup, setBackup] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code')).trim().replace(/\s/g, '');
    const trustDevice = form.get('trust') === 'on';
    setPending(true);
    setError('');
    const { error: failed } = backup
      ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice })
      : await authClient.twoFactor.verifyTotp({ code, trustDevice });
    setPending(false);
    if (failed) {
      if (failed.status === 401 && /session|expired/i.test(failed.message ?? '')) return setError('This took too long. Please log in again.');
      return setError(backup ? 'That backup code isn’t right, or it’s been used.' : 'That code isn’t right. Use the newest one in your app.');
    }
    router.replace('/account/');
  }

  return (
    <form className="grid justify-items-start gap-5" onSubmit={submit}>
      <label className={fieldLabel}>
        {backup ? 'Backup code' : 'Code from your authenticator app'}
        <input
          key={backup ? 'backup' : 'app'}
          className={`${field} tracking-[0.15em]`}
          name="code"
          inputMode={backup ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          maxLength={backup ? 24 : 7}
          placeholder={backup ? 'abcde-12345' : '123456'}
          autoFocus
          required
        />
      </label>
      <label className="choice">
        <input className="switch" type="checkbox" role="switch" name="trust" />
        <span>Don’t ask again on this device for 30 days</span>
      </label>
      {error && (
        <p role="alert" className={formError}>
          {error}
        </p>
      )}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Checking…' : 'Log in'}
      </button>
      <button className="inline-flex min-h-11 cursor-pointer items-center underline" type="button" onClick={() => setBackup((value) => !value)}>
        {backup ? 'Use the app code instead' : 'Lost your phone? Use a backup code'}
      </button>
    </form>
  );
}
