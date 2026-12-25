import { createHmac, timingSafeEqual } from 'node:crypto';
import { siteUrl } from '@/data/site';

// Server only. The link in a client's emails that opens their booking without logging in. The key is
// signed with the site's secret, so it can't be guessed or changed to open someone else's booking.

function secret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error('BETTER_AUTH_SECRET is not set.');
  return value;
}

export const manageKey = (bookingId: string) =>
  createHmac('sha256', secret()).update(`manage-booking:${bookingId}`).digest('base64url').slice(0, 32);

export function isManageKey(bookingId: string, key: unknown) {
  if (typeof key !== 'string' || key.length !== 32) return false;
  return timingSafeEqual(Buffer.from(key), Buffer.from(manageKey(bookingId)));
}

export const manageUrl = (bookingId: string) => `${siteUrl()}/booking/${bookingId}/?key=${manageKey(bookingId)}`;
