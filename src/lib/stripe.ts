import Stripe from 'stripe';

// Server only. The key has no NEXT_PUBLIC_ prefix, so Next.js never sends it to the browser.
// Created on first use so the site can still build without Stripe keys.
let client: Stripe | undefined;

export function stripe(): Stripe {
  const key = process.env.STRIPE_API_KEY;
  if (!key) throw new Error('STRIPE_API_KEY is not set.');
  client ??= new Stripe(key);
  return client;
}
