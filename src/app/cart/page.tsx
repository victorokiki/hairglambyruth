import { shopOpen } from '@/data/products';
import { site } from '@/data/site';
import type { Metadata } from 'next';
import CartPage from '@/components/CartPage';
import PriceSync from '@/components/PriceSync';
import { loadPrices } from '@/lib/prices';
import { RevealHeading } from '@/components/Reveal';
import { couponMessages } from '@/lib/coupons';
import { getPlatform } from '@/lib/platform';
import { currentUserIfAvailable } from '@/lib/session';
import ClientTabs from '@/components/ClientTabs';

export const metadata: Metadata = {
  title: `Your Cart | ${site.name}`,
  robots: { index: false, follow: false },
};

const errors: Record<string, string> = {
  taken: 'Your time was just taken. Please choose another one.',
  time: 'Please choose a time for your visit.',
  details: 'Please check your name, email and phone number.',
  changed: 'Something in your cart has changed. Please check it and try again.',
  empty: 'Your cart is empty.',
  terms: 'Please agree to the Terms and Refund policy before paying.',
  checkout: 'We couldn’t open the payment page, and you haven’t been charged. Please try again.',
  unavailable: 'Checkout isn’t available right now, and you haven’t been charged. Please try again in a few minutes.',
  left: 'You left the payment page, so nothing was booked and you haven’t been charged. Your cart is still here.',
  'coupon-covers-all': `That code covers your whole order, so please message ${site.owner} on Instagram to book it.`,
  ...Object.fromEntries(Object.entries(couponMessages).map(([problem, text]) => [`coupon-${problem}`, `Your code wasn’t applied. ${text}`])),
};

export default async function Cart({ searchParams }: { searchParams: Promise<{ error?: string | string[]; code?: string | string[] }> }) {
  const { error, code } = await searchParams;
  const [client, prices, { off }] = await Promise.all([currentUserIfAvailable(), loadPrices(true), getPlatform()]);
  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <div className="wrap max-w-[46rem]">
        <RevealHeading as="h1" now>
          Your cart
        </RevealHeading>
        <PriceSync prices={prices} />
        <CartPage
          shop={shopOpen && !off.includes('shop')}
          coupons={!off.includes('coupons')}
          message={typeof error === 'string' ? errors[error] : undefined}
          startCode={typeof code === 'string' ? code.slice(0, 20) : undefined}
          prefill={{
            firstName: client?.firstName ?? '',
            lastName: client?.lastName ?? '',
            email: client?.email ?? '',
            phone: client?.phone ?? '',
          }}
        />
      </div>
      <ClientTabs active={null} />
    </section>
  );
}
