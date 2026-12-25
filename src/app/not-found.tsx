import { site } from '@/data/site';
import Link from 'next/link';
import { pageMeta } from '@/lib/metadata';
import { RevealHeading } from '@/components/Reveal';

export const metadata = pageMeta(
  `Page not found | ${site.name}`,
  "This page doesn't exist. See services and prices or book an appointment.",
);

export default function NotFound() {
  return (
    <section className="py-(--section)">
      <div className="wrap flex flex-col items-start gap-6">
        <RevealHeading as="h1" now>This page doesn't exist</RevealHeading>
        <p className="lede" data-reveal-now="fade">Check the address, or go to services and prices.</p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn" href="/services/">
            See services and prices
          </Link>
          <Link className="btn btn-outline" href="/">
            Go to home page
          </Link>
        </div>
      </div>
    </section>
  );
}
