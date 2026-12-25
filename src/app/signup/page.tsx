import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthPage, { privateMeta } from '@/components/auth/AuthPage';
import { SignupForm } from '@/components/auth/AuthForms';
import { currentUser } from '@/lib/session';

export const metadata = privateMeta('Create an account');

export default async function Signup() {
  if (await currentUser()) redirect('/account/');

  return (
    <AuthPage
      title="Create an account"
      footer={
        <>
          Already have one? <Link href="/login/">Log in</Link>.
        </>
      }
    >
      <SignupForm />
    </AuthPage>
  );
}
