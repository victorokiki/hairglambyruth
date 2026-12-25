import { site } from '@/data/site';
import LegalPage from '@/components/LegalPage';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Cookies | ${site.name}, ${site.city}`,
  `The cookies used on the ${site.name} website.`,
  '/cookies/',
);

export default function Cookies() {
  return (
    <LegalPage title="Cookies" updated="November 7, 2026">
      <p>Cookies are small files a website saves in your browser. This site keeps them to a minimum.</p>

      <h2>Cookies we use</h2>
      <p>
        We only set cookies that keep you logged in to your account and protect your login. They&rsquo;re needed for
        accounts to work. We don&rsquo;t use cookies for advertising or analytics.
      </p>

      <h2>Browser storage</h2>
      <p>
        We use your browser&rsquo;s local storage to remember your cart, theme choice, coupon code and dismissed
        offers. These settings stay in that browser until you clear them or the site updates them.
      </p>

      <h2>Cookies from our payment service</h2>
      <p>
        When you pay on Stripe&rsquo;s page, Stripe may set its own cookies. Its privacy policy explains how
        they&rsquo;re used.
      </p>

      <h2>Your choices</h2>
      <p>
        You can clear or block cookies in your browser settings. If you block them, you won&rsquo;t be able to log in,
        and paying a deposit may not work properly.
      </p>
    </LegalPage>
  );
}
