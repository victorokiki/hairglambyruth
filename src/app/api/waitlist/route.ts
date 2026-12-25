import { hasFeature, isSuspended } from '@/lib/platform';
import { NextResponse } from 'next/server';
import { type Bookable, findBookable, MAX_STYLES, priceVisit } from '@/data/services';
import { sendWaitlistJoinedEmail } from '@/lib/booking-email';
import { loadPrices } from '@/lib/prices';
import { limits } from '@/lib/profile';
import { currentUserIfAvailable } from '@/lib/session';
import { scheduleChanged } from '@/lib/schedule';
import { getEntry, isPart, joinWaitlist, removeEntry } from '@/lib/waitlist';

export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Joining the waitlist for a full day, from the cart. Everything is checked again here.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
  if (!body || typeof body !== 'object') return fail('changed');
  if (!(await hasFeature('waitlist')) || (await isSuspended())) return fail('closed', 409);

  const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
  const firstName = text(body.firstName, limits.name);
  const lastName = text(body.lastName, limits.name);
  const email = text(body.email, 255).toLowerCase();
  const phone = text(body.phone, limits.phone);
  if (!firstName || !lastName || !EMAIL.test(email) || !phone) return fail('details');
  if (typeof body.day !== 'string' || !DAY.test(body.day) || !isPart(body.part)) return fail('changed');

  await loadPrices(true);
  const styles: unknown = body.cart?.styles;
  const addOnNames: unknown = body.cart?.addOns;
  if (!Array.isArray(styles) || !Array.isArray(addOnNames) || styles.length === 0 || styles.length > MAX_STYLES) return fail('changed');
  const services: Bookable[] = [];
  for (const id of styles) {
    const service = findBookable(id);
    if (!service) return fail('changed');
    services.push(service);
  }
  const { addOns } = priceVisit(services, addOnNames.map(String));

  try {
    const user = await currentUserIfAvailable();
    const result = await joinWaitlist({
      day: body.day,
      part: body.part,
      styleLabel: services.map((service) => service.label).join(' + '),
      cart: { styles: styles.map(String), addOns },
      clientName: `${firstName} ${lastName}`,
      clientEmail: email,
      clientPhone: phone,
      userId: user?.id ?? null,
    });
    if ('problem' in result) return fail(result.problem, 409);
    if (!result.again) {
      const entry = await getEntry(result.id);
      if (entry) await sendWaitlistJoinedEmail(entry).catch(() => console.error('Could not send the waitlist email.'));
    }
    return NextResponse.json({ ok: true, id: result.id, again: result.again });
  } catch (error) {
    console.error('Could not join the waitlist.', error);
    return fail('unavailable', 503);
  }
}

// Undo, straight after joining. The id is long and random, and only the browser that joined has it.
export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const id = typeof body?.id === 'string' ? body.id : '';
  try {
    const left = await removeEntry(id);
    if (!left) return NextResponse.json({ error: 'missing' }, { status: 404 });
    if (left.status === 'offered') await scheduleChanged();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
