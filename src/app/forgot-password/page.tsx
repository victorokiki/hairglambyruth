import Link from 'next/link';
import AuthPage, { privateMeta } from '@/components/auth/AuthPage';
import { ForgotPasswordForm } from '@/components/auth/AuthForms';

export const metadata = privateMeta('Forgot your password');

export default function ForgotPassword() {
  return (
    <AuthPage title="Forgot your password?" footer={<Link href="/login/">Back to log in</Link>}>
      <ForgotPasswordForm />
    </AuthPage>
  );
}
