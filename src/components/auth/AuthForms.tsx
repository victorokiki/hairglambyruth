'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { authClient } from '@/lib/auth-client';
import { field, fieldLabel, formError } from '@/lib/forms';
import NewPassword, { passwordsMatch } from '@/components/auth/NewPassword';
import { limits } from '@/lib/profile';

const value = (form: FormData, name: string) => String(form.get(name) ?? '');

function friendlyError(status: number, fallback: string) {
  if (status === 429) return 'Too many attempts. Please wait 15 minutes and try again.';
  return fallback;
}

function useSubmit(run: (form: FormData) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await run(new FormData(event.currentTarget));
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return { pending, error, setError, onSubmit };
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid gap-3">
      {children}
    </div>
  );
}

function Fail({ message }: { message: string }) {
  return message ? (
    <p role="alert" className={formError}>
      {message}
    </p>
  ) : null;
}

export function LoginForm() {
  const router = useRouter();
  const { pending, error, setError, onSubmit } = useSubmit(async (form) => {
    const { data, error: failed } = await authClient.signIn.email({
      email: value(form, 'email'),
      password: value(form, 'password'),
    });
    // Accounts with two-step login are sent on to the code page instead.
    if (!failed && (data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) return;
    if (!failed) {
      // The account page sends admins on to the admin area.
      router.replace('/account/');
      return;
    }
    if (failed.code === 'EMAIL_NOT_VERIFIED') {
      setError('Please confirm your email first. We just sent you a new link.');
    } else if (failed.status === 403) {
      setError('We couldn’t log you in from this page. Please refresh it and try again.');
    } else {
      setError(friendlyError(failed.status, 'That email or password is not right.'));
    }
  });

  return (
    <form className="grid justify-items-start gap-5" onSubmit={onSubmit}>
      <label className={fieldLabel}>
        Email
        <input className={field} type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
      </label>
      <label className={fieldLabel}>
        Password
        <input className={field} type="password" name="password" autoComplete="current-password" placeholder="Your password" required />
      </label>
      <Fail message={error} />
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Logging in…' : 'Log in'}
      </button>
      <p>
        <Link href="/forgot-password/">Forgot your password?</Link>
      </p>
    </form>
  );
}

// The box every new client ticks: agreeing to the Terms and the Refund policy. Shared with checkout.
export function TermsCheckbox({ checked, onChange, name = 'terms' }: { checked: boolean; onChange: (value: boolean) => void; name?: string }) {
  return (
    <label className="choice items-start text-[0.9375rem]">
      <input className="mt-0.5" type="checkbox" name={name} value="yes" checked={checked} onChange={(event) => onChange(event.target.checked)} required />
      <span>
        I agree to the{' '}
        <Link href="/terms/" target="_blank">
          Terms
        </Link>{' '}
        and the{' '}
        <Link href="/refunds/" target="_blank">
          Refund policy
        </Link>
        .
      </span>
    </label>
  );
}

export function SignupForm() {
  const [sent, setSent] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const { pending, error, setError, onSubmit } = useSubmit(async (form) => {
    if (!passwordsMatch(form)) {
      setError('The passwords don’t match.');
      return;
    }
    if (!agreed) {
      setError('Please agree to the Terms and Refund policy to create an account.');
      return;
    }
    const firstName = value(form, 'firstName').trim();
    const lastName = value(form, 'lastName').trim();
    const { error: failed } = await authClient.signUp.email({
      name: `${firstName} ${lastName}`,
      firstName,
      lastName,
      email: value(form, 'email'),
      password: value(form, 'password'),
      acceptedTerms: true,
      callbackURL: '/account/',
    });
    if (failed) {
      setError(friendlyError(failed.status, failed.message ?? 'We couldn’t create your account. Please try again.'));
    } else {
      setSent(true);
    }
  });

  if (sent) {
    return (
      <Notice>
        <h2 className="text-[1.375rem]">Check your email</h2>
        <p>We sent you a link to confirm your account. It may take a minute to arrive.</p>
      </Notice>
    );
  }

  return (
    <form className="grid justify-items-start gap-5" onSubmit={onSubmit}>
      <div className="grid w-full gap-5 xs:grid-cols-2">
        <label className={fieldLabel}>
          First name
          <input className={field} name="firstName" autoComplete="given-name" maxLength={limits.name} placeholder="Tasha" required />
        </label>
        <label className={fieldLabel}>
          Last name
          <input className={field} name="lastName" autoComplete="family-name" maxLength={limits.name} placeholder="Brown" required />
        </label>
      </div>
      <label className={fieldLabel}>
        Email
        <input className={field} type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
      </label>
      <NewPassword />
      <TermsCheckbox checked={agreed} onChange={setAgreed} />
      <Fail message={error} />
      <button className="btn" type="submit" disabled={pending || !agreed}>
        {pending ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { pending, error, setError, onSubmit } = useSubmit(async (form) => {
    const { error: failed } = await authClient.requestPasswordReset({
      email: value(form, 'email'),
      redirectTo: '/reset-password/',
    });
    if (failed) {
      setError(friendlyError(failed.status, 'We couldn’t send that email. Please try again.'));
    } else {
      setSent(true);
    }
  });

  if (sent) {
    return (
      <Notice>
        <h2 className="text-[1.375rem]">Check your email</h2>
        <p>If that email has an account, we sent it a link to choose a new password.</p>
      </Notice>
    );
  }

  return (
    <form className="grid justify-items-start gap-5" onSubmit={onSubmit}>
      <label className={fieldLabel}>
        Email
        <input className={field} type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
      </label>
      <Fail message={error} />
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Sending…' : 'Send reset link'}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { pending, error, setError, onSubmit } = useSubmit(async (form) => {
    if (!passwordsMatch(form)) {
      setError('The passwords don’t match.');
      return;
    }
    const { error: failed } = await authClient.resetPassword({
      newPassword: value(form, 'password'),
      token,
    });
    if (failed) {
      setError(friendlyError(failed.status, 'This link has expired. Please ask for a new one.'));
    } else {
      setDone(true);
    }
  });

  if (done) {
    return (
      <Notice>
        <h2 className="text-[1.375rem]">Password changed</h2>
        <p>
          <Link className="btn" href="/login/">
            Log in
          </Link>
        </p>
      </Notice>
    );
  }

  return (
    <form className="grid justify-items-start gap-5" onSubmit={onSubmit}>
      <NewPassword label="New password" />
      <Fail message={error} />
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save new password'}
      </button>
    </form>
  );
}
