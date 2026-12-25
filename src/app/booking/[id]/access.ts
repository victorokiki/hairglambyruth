import { isManageKey } from '@/lib/manage-link';
import { getBooking } from '@/lib/schedule';
import { currentUserIfAvailable } from '@/lib/session';

const ID = /^[0-9a-f-]{36}$/;

// A booking opens with the key from the client's email, or for the signed-in client it belongs to.
// Anything else gets the same "not found" answer, so nobody can tell which bookings exist.
export async function openBooking(id: string, key: unknown) {
  if (!ID.test(id)) return null;
  const booking = await getBooking(id);
  if (!booking || booking.status === 'held') return null;
  if (isManageKey(id, key)) return booking;
  const user = await currentUserIfAvailable();
  if (user && (booking.userId === user.id || booking.clientEmail.toLowerCase() === user.email.toLowerCase())) return booking;
  return null;
}
