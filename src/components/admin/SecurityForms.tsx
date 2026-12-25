'use client';

import Switch from '@/components/Switch';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import NewPassword, { passwordsMatch } from '@/components/auth/NewPassword';
import { authClient } from '@/lib/auth-client';
import { field, fieldLabel, formError } from '@/lib/forms';
import Dismissible from '@/components/Dismissible';

const errorText = (status?: number) =>
  status === 429 ? 'Too many tries. Please wait 15 minutes.' : 'That didn’t work. Check your password and try again.';

export function ChangePassword() {
  const [state, setState] = useState<{ done?: boolean; error?: string; pending?: boolean }>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!passwordsMatch(form)) return setState({ error: 'The new passwords don’t match.' });
    setState({ pending: true });
    const { error } = await authClient.changePassword({
      currentPassword: String(form.get('current')),
      newPassword: String(form.get('password')),
      // Anyone else logged in as Ruth, on another phone or computer, is logged out.
      revokeOtherSessions: true,
    });
    if (error) return setState({ error: error.status === 400 ? 'Your current password isn’t right.' : errorText(error.status) });
    formElement.reset();
    setState({ done: true });
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <h3 className="text-[1.0625rem] font-medium">Change password</h3>
      <label className={fieldLabel}>
        Current password
        <input className={field} type="password" name="current" autoComplete="current-password" placeholder="Your password now" required />
      </label>
      <NewPassword label="New password" />
      {state.error && (
        <p role="alert" className={formError}>
          {state.error}
        </p>
      )}
      {state.done && (
        <Dismissible>
          <p className="py-2.5 font-medium">Password changed. You’ve been logged out everywhere else.</p>
        </Dismissible>
      )}
      <p>
        <button className="btn btn-outline" type="submit" disabled={state.pending}>
          {state.pending ? 'Saving…' : 'Change password'}
        </button>
      </p>
    </form>
  );
}

// An authenticator app (Google Authenticator, 1Password, Apple Passwords) gives a new 6-digit code every
// 30 seconds. With this on, logging in needs the password and a code, so a stolen password isn't enough.
export function TwoStepLogin({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<'idle' | 'password' | 'scan' | 'off-password'>('idle');
  const [setup, setSetup] = useState<{ uri: string; secret: string; codes: string[] } | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    const { data, error: failed } = await authClient.twoFactor.enable({ password: String(new FormData(event.currentTarget).get('password')) });
    setPending(false);
    if (failed || !data || !('totpURI' in data)) return setError(errorText(failed?.status));
    const secret = new URL(data.totpURI).searchParams.get('secret') ?? '';
    setSetup({ uri: data.totpURI, secret, codes: data.backupCodes });
    setStep('scan');
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    const { error: failed } = await authClient.twoFactor.verifyTotp({ code: String(new FormData(event.currentTarget).get('code')).replace(/\s/g, '') });
    setPending(false);
    if (failed) return setError('That code isn’t right. Codes change every 30 seconds, so use the newest one.');
    setStep('idle');
    setSetup(null);
    router.refresh();
  }

  async function turnOff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    const { error: failed } = await authClient.twoFactor.disable({ password: String(new FormData(event.currentTarget).get('password')) });
    setPending(false);
    if (failed) return setError(errorText(failed.status));
    setStep('idle');
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      <h3 className="text-[1.0625rem] font-medium">Two-step login</h3>
      <p>
        {enabled
          ? 'On. Logging in needs a code from your authenticator app.'
          : 'Off. Adds a code from an authenticator app when you log in.'}
      </p>
      {error && (
        <p role="alert" className={formError}>
          {error}
        </p>
      )}

      {step === 'idle' && (
        <p>
          <Switch type="button" on={enabled} label="Two-step login" onClick={() => setStep(enabled ? 'off-password' : 'password')} />
        </p>
      )}

      {(step === 'password' || step === 'off-password') && (
        <form className="grid gap-3" onSubmit={step === 'password' ? start : turnOff}>
          <label className={fieldLabel}>
            Your password, to confirm it’s you
            <input className={field} type="password" name="password" autoComplete="current-password" placeholder="Your password" required />
          </label>
          <p className="flex flex-wrap gap-3">
            <button className="btn" type="submit" disabled={pending}>
              {pending ? 'Checking…' : step === 'password' ? 'Continue' : 'Turn off two-step login'}
            </button>
            <button className="btn btn-outline" type="button" onClick={() => setStep('idle')}>
              Cancel
            </button>
          </p>
        </form>
      )}

      {step === 'scan' && setup && (
        <div className="grid gap-4">
          <ol className="grid list-decimal gap-3 pl-5">
            <li>
              On this phone, <a href={setup.uri}>open it in your authenticator app</a>. On a computer, add an account in the app and type this
              key: <code className="font-medium tracking-[0.06em]">{setup.secret.match(/.{1,4}/g)?.join(' ')}</code>
            </li>
            <li>
              Keep these backup codes somewhere safe, such as a photo or your password manager. Each one works once if you lose your phone.
              <ul className="mt-2 grid grid-cols-2 gap-1 font-medium tracking-[0.04em] sm:grid-cols-5">
                {setup.codes.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
            </li>
            <li>Enter the 6-digit code the app shows now.</li>
          </ol>
          <form className="flex flex-wrap items-end gap-3" onSubmit={confirm}>
            <label className={`${fieldLabel} !w-auto`}>
              Code
              <input
                className={`${field} w-[9rem] tracking-[0.2em]`}
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                placeholder="123456"
                required
              />
            </label>
            <button className="btn" type="submit" disabled={pending}>
              {pending ? 'Checking…' : 'Turn on'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
