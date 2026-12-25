import Link from 'next/link';
import LegalPage from '@/components/LegalPage';
import { site } from '@/data/site';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Terms | ${site.name}, ${site.city}`,
  `The terms for booking hair styling appointments with ${site.name} in ${site.place}.`,
  '/terms/',
);

export default function Terms() {
  return (
    <LegalPage title="Terms" updated="November 7, 2026">
      <p>
        These terms apply when you use this website or book an appointment with {site.name} in {site.city},{' '}
        {site.region}. By booking, you agree to them.
      </p>

      <h2>Booking</h2>
      <p>
        Add your styles and any extras to your cart, choose one appointment time for the whole visit, then pay
        your deposit. Your appointment is confirmed when payment succeeds.
      </p>

      <h2>Prices and payment</h2>
      <p>
        Prices are in Canadian dollars and may change. Appointments are not billed by the hour. You pay the price of
        your style and any add-ons, less your deposit, at your appointment. Some styles need extensions, and{' '}
        <Link href="/services/">the Services page</Link> shows how many packs are recommended.
      </p>

      <h2>Deposits</h2>
      <p>
        A {site.depositPercent}% non-refundable deposit is required to book. See the <Link href="/refunds/">Refunds</Link> page.
      </p>

      <h2>Your account</h2>
      <p>
        Keep your login details private, and keep your contact details and hair notes up to date. Tell {site.owner} about
        allergies or a sensitive scalp before your appointment.
      </p>

      <h2>Photos and content</h2>
      <p>The photos and text on this website belong to {site.name} or its licensors. Please don&rsquo;t reuse them without permission.</p>

      <h2>Questions</h2>
      <p>
        Message {site.owner} on <a href={site.instagram}>Instagram</a>.
      </p>
    </LegalPage>
  );
}
