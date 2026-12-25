import LegalPage from '@/components/LegalPage';
import { site } from '@/data/site';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Refunds | ${site.name}, ${site.city}`,
  `The deposit and refund policy for ${site.name} appointments in ${site.place}.`,
  '/refunds/',
);

export default function Refunds() {
  return (
    <LegalPage title="Refunds" updated="November 7, 2026">
      <h2>Deposits</h2>
      <p>
        A {site.depositPercent}% deposit is required to book, and it&rsquo;s non-refundable. It holds your appointment and counts toward
        the price of your style.
      </p>

      <h2>The rest of your payment</h2>
      <p>Your deposit covers {site.depositPercent}% of your visit, including the extras chosen in your cart. You pay the remaining balance at your appointment.</p>

      <h2>Questions about a payment</h2>
      <p>
        If you think you&rsquo;ve been charged by mistake, or your payment succeeded but your booking wasn&rsquo;t confirmed, message{' '}
        {site.owner} on <a href={site.instagram}>Instagram</a>.
      </p>
    </LegalPage>
  );
}
