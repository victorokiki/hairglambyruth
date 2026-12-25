import Link from 'next/link';
import AuthPage, { privateMeta } from '@/components/auth/AuthPage';
import { ResetPasswordForm } from '@/components/auth/AuthForms';

export const metadata = privateMeta('Choose a new password');

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[] }>;
}) {
  const { token, error } = await searchParams;

  if (typeof token !== 'string' || error) {
    return (
      <AuthPage title="This link has expired">
        <p>Reset links only work for a short time.</p>
        <Link className="btn mt-5" href="/forgot-password/">
          Ask for a new link
        </Link>
      </AuthPage>
    );
  }

  return (
    <AuthPage title="Choose a new password">
      <ResetPasswordForm token={token} />
    </AuthPage>
  );
}
