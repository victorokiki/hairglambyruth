import LegalPage from '@/components/LegalPage';
import { site } from '@/data/site';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Privacy | ${site.name}, ${site.city}`,
  `What personal information ${site.name} collects, why, who it is shared with, and how to see or delete yours.`,
  '/privacy/',
);

export default function Privacy() {
  return (
    <LegalPage title="Privacy" updated="November 5, 2026">
      <p>This page explains what {site.name} collects when you use this website, and what happens to it.</p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <b>If you create an account:</b> your name, email, password (stored in a form that can&rsquo;t be read),
          phone number and hair notes, if you add them.
        </li>
        <li>
          <b>When you&rsquo;re logged in:</b> your IP address and browser type, to keep your login secure.
        </li>
        <li>
          <b>When you book:</b> your name, email, phone number, the style and time you chose, and any notes you add.
          Stripe handles your card details, and we never see your full card number.
        </li>
        <li>
          <b>If you contact us:</b> what you send.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        We use it to take bookings and deposits, send confirmation and account emails, and do your hair the way you
        want it. {site.owner} can read your hair notes, and may keep private notes about your appointments on your account.
        We don&rsquo;t sell your information.
      </p>

      <h2>Who we share it with</h2>
      <p>Only the services that run the site and bookings:</p>
      <ul>
        <li>Stripe, for payments</li>
        <li>Our email providers, to send messages to you and to {site.owner}</li>
        <li>Our website host, which stores the site and client accounts</li>
      </ul>

      <h2>See, change or delete your information</h2>
      <p>
        You can change your details on your <a href="/account/">account page</a>. To see what we hold about you, or
        to have it deleted, message {site.owner} on <a href={site.instagram}>Instagram</a>. Payment and booking records may need to be
        kept for tax and accounting reasons.
      </p>
    </LegalPage>
  );
}
