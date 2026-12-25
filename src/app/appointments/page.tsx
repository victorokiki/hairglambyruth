import { site } from '@/data/site';
import Link from 'next/link';
import BraidPicker from '@/components/BraidPicker';
import PriceSync from '@/components/PriceSync';
import { loadPrices } from '@/lib/prices';
import { pageMeta } from '@/lib/metadata';
import { RevealHeading } from '@/components/Reveal';
import ClientTabs from '@/components/ClientTabs';

export const metadata = pageMeta(
  `Book an appointment | ${site.name}, ${site.city}`,
  `Choose your styles and an open time, then pay a ${site.depositPercent}% deposit to book with ${site.name} in ${site.place}.`,
  '/appointments/',
);

export default async function Appointments() {
  const prices = await loadPrices();
  return (
    <>
      <section className="pb-8 pt-[clamp(1rem,3vw,2.5rem)]">
        <div className="wrap">
          <RevealHeading as="h1" now>
            Book your appointment
          </RevealHeading>
          <p className="lede mt-3" data-reveal-now="fade">
            Choose your styles, or see <Link href="/services/">all prices</Link>.
          </p>
        </div>
      </section>
      <PriceSync prices={prices} />
      <BraidPicker flush />
      <ClientTabs active={null} />
    </>
  );
}
