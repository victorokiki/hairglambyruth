'use client';

import { ArrowRight, Check, Copy } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { useState } from 'react';
import { saveCode } from '@/components/CouponBox';

export type HomeOffer = { code: string; label: string; text: string; custom: boolean; endsOn: string | null };

const endDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

// Ruth's running offer on the home page, a compact strip under the hero. Tapping the code copies it and
// saves it to the cart, so it's applied at checkout without typing; Book & Save does the same and starts booking.
export default function OfferCard({ offer }: { offer: HomeOffer }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    saveCode(offer.code);
    try {
      await navigator.clipboard.writeText(offer.code);
    } catch {
      // Some browsers block the clipboard; the code is still saved to the cart.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  // "15% off" reads as "15% off your next hairstyle". Ruth's own wording, if she wrote some, wins.
  const headline = offer.custom ? offer.text : `${offer.label} your next hairstyle`;

  return (
    <section className="offer-card" aria-labelledby="offer-title">
      <div className="offer-card-top">
        {/* A small ticket drawn in code. */}
        <span className="offer-ticket" aria-hidden="true">
          %
        </span>
        <div className="min-w-0">
          <p className="offer-card-pill">Limited-time offer{offer.endsOn ? ` · until ${endDate(offer.endsOn)}` : ''}</p>
          <h2 id="offer-title" className="offer-card-title">
            {headline}
          </h2>
        </div>
      </div>
      <div className="offer-card-actions">
        <button type="button" className="offer-code" onClick={copy} aria-label={`Copy code ${offer.code}`}>
          <Icon icon={copied ? Check : Copy} size="button" />
          <span>{copied ? 'Copied' : offer.code}</span>
        </button>
        <Link className="btn btn-sm gap-1.5 whitespace-nowrap" href="/appointments/" onClick={() => saveCode(offer.code)}>
          Book &amp; Save
          <Icon icon={ArrowRight} size="button" />
        </Link>
      </div>
      <p className="sr-only" aria-live="polite">
        {copied ? 'Code copied. It’ll be applied in your cart.' : ''}
      </p>
    </section>
  );
}
