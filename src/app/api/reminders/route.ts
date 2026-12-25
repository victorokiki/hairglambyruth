import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { sendReminderEmail } from '@/lib/booking-email';
import { getDueReminders, markReminderSent, scheduleChanged } from '@/lib/schedule';

export const dynamic = 'force-dynamic';

// Sends the day-before reminders and keeps the waitlist moving. A cPanel cron job calls this every hour, with CRON_SECRET in the
// Authorization header, so each client hears about a day before their appointment. Safe to call often:
// each booking gets one reminder, and a new one again only if it moves.
function allowed(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  return Boolean(secret) && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export async function GET(request: Request) {
  if (!allowed(request)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });

  // Hands on waitlist offers that ran out, and offers times freed by unpaid checkouts.
  await scheduleChanged();

  let due;
  try {
    due = await getDueReminders();
  } catch {
    console.error('Could not load bookings for reminders.');
    return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
  }

  let sent = 0;
  let failed = 0;
  for (const booking of due) {
    try {
      await sendReminderEmail(booking);
      await markReminderSent(booking.id);
      sent += 1;
    } catch {
      console.error(`Could not send the reminder for booking ${booking.id}.`);
      failed += 1;
    }
  }
  return NextResponse.json({ sent, failed }, { status: failed ? 500 : 200, headers: { 'Cache-Control': 'no-store' } });
}
