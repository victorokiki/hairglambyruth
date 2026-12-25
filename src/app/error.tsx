'use client';

import Link from 'next/link';

// Shown if a page can't load, such as accounts while the database is down. Booking doesn't depend on it.
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap max-w-[40rem]">
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">This page isn&rsquo;t available right now</h1>
        <p className="mt-4">Please try again in a few minutes. You can still book an appointment.</p>
        <p className="mt-6 flex flex-wrap gap-3">
          <button className="btn" type="button" onClick={reset}>
            Try again
          </button>
          <Link className="btn btn-outline" href="/services/">
            See services and prices
          </Link>
        </p>
      </div>
    </section>
  );
}
