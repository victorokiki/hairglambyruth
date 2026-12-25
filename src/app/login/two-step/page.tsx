import Link from 'next/link';
import AuthPage, { privateMeta } from '@/components/auth/AuthPage';
import TwoStepForm from '@/components/auth/TwoStepForm';

export const metadata = privateMeta('Two-step login');

export default function TwoStep() {
  return (
    <AuthPage
      title="One more step"
      footer={
        <>
          Started again? <Link href="/login/">Log in</Link>.
        </>
      }
    >
      <TwoStepForm />
    </AuthPage>
  );
}
