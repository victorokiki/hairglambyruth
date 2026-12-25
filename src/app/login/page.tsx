import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthPage, { privateMeta } from '@/components/auth/AuthPage';
import { LoginForm } from '@/components/auth/AuthForms';
import { currentUser } from '@/lib/session';

export const metadata = privateMeta('Log in');

export default async function Login() {
  if (await currentUser()) redirect('/account/');

  return (
    <AuthPage
      title="Log in"
      footer={
        <>
          New here? <Link href="/signup/">Create an account</Link>.
        </>
      }
    >
      <LoginForm />
    </AuthPage>
  );
}
