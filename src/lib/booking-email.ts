import { createHash, randomUUID } from 'node:crypto';
import { formatCents } from '@/data/services';
import { site, siteUrl } from '@/data/site';
import { manageUrl } from '@/lib/manage-link';
import type { Booking, Order } from '@/lib/schedule';
import { formatDay, formatWhen } from '@/lib/schedule-time';
import { daysLabel, getSettings } from '@/lib/settings';

// Server only. Emails are text only, so nothing a client typed can end up as HTML in an email.

type Email = { to: string; reply_to?: string; subject: string; text: string };

function settings() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.DEPOSIT_EMAIL_FROM;
  const ruth = process.env.DEPOSIT_EMAIL_TO;
  if (!apiKey || !from || !ruth) {
    throw new Error('RESEND_API_KEY, DEPOSIT_EMAIL_FROM and DEPOSIT_EMAIL_TO must all be set.');
  }
  return { apiKey, from, ruth };
}

const summary = (booking: Booking) =>
  [
    `When: ${formatWhen(booking.start)}`,
    `Style: ${booking.styleLabel}`,
    booking.addOns.length ? `Extras: ${booking.addOns.join(', ')}` : null,
    booking.discountCents ? `Discount (${booking.couponCode}): -${formatCents(booking.discountCents)} CAD` : null,
    `Total: ${formatCents(booking.totalCents)} CAD`,
    `Deposit paid: ${formatCents(booking.depositCents)} CAD`,
    ...(booking.onlinePaidCents > 0 ? [`Paid online since: ${formatCents(booking.onlinePaidCents)} CAD`] : []),
    `Left to pay at your appointment: ${formatCents(Math.max(0, booking.totalCents - booking.depositCents - booking.onlinePaidCents - booking.balancePaidCents))} CAD`,
  ]
    .filter(Boolean)
    .join('\n');

const changeNote = (bookings: Booking[], cutoffDays: number) =>
  [
    `Your deposit is non-refundable. To ask ${site.owner} to move your appointment, up to ${daysLabel(cutoffDays)} before it starts:`,
    ...bookings.map((booking) => manageUrl(booking.id)),
    'To cancel, or for anything closer to your appointment, reply to this email.',
  ].join('\n');

// Tries every email, so one bad client address can't stop Ruth hearing about a booking.
async function sendAll(emails: { key: string; email: Email }[]) {
  const { apiKey, from } = settings();
  const results = await Promise.allSettled(emails.map(({ key, email }) => send(apiKey, from, key, email)));
  const failed = results.filter((result) => result.status === 'rejected');
  if (failed.length) {
    throw new Error(`${failed.length} booking email(s) failed: ${failed.map((f) => f.reason).join('; ')}`);
  }
}

// What the code took off the products: the order's whole discount, less what each booking carries.
const productDiscount = (order: Order, bookings: Booking[]) =>
  order.discountCents - bookings.reduce((sum, booking) => sum + booking.discountCents, 0);

const orderSummary = (order: Order, bookings: Booking[]) =>
  [
    ...bookings.map(summary),
    order.products.length
      ? `Products (pick up at your appointment, or arrange a time with ${site.owner}):\n${order.products
          .map((product) => `${product.quantity} x ${product.name}: ${formatCents(product.priceCents * product.quantity)} CAD`)
          .join('\n')}`
      : null,
    productDiscount(order, bookings) > 0
      ? `Product discount (${order.couponCode}): -${formatCents(productDiscount(order, bookings))} CAD`
      : null,
    `Paid today: ${formatCents(order.depositCents + order.productsCents)} CAD`,
  ]
    .filter(Boolean)
    .join('\n\n');

// Throws if either email fails, so the webhook reports a failure and Stripe tries again.
export async function sendOrderEmails(order: Order, bookings: Booking[]) {
  const { ruth } = settings();
  const cutoffDays = (await getSettings()).rescheduleCutoffDays;
  await sendAll([
    {
      key: `order-ruth/${order.id}`,
      email: {
        to: ruth,
        reply_to: order.clientEmail,
        subject: bookings.length ? `New booking: ${formatWhen(bookings[0].start)}` : `New shop order: ${order.clientName}`,
        text: [
          orderSummary(order, bookings),
          `Client: ${order.clientName}\nEmail: ${order.clientEmail}\nPhone: ${order.clientPhone}`,
          order.notes ? `Their notes:\n${order.notes}` : null,
          'To contact the client, reply to this message.',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    },
    {
      key: `order-client/${order.id}`,
      email: {
        to: order.clientEmail,
        reply_to: ruth,
        subject: bookings.length ? `You're booked: ${formatWhen(bookings[0].start)}` : 'Thank you for your order',
        text: [
          `Thank you, ${order.clientName}. ${bookings.length ? 'Your booking is confirmed.' : 'We have your order.'}`,
          orderSummary(order, bookings),
          bookings.length ? changeNote(bookings, cutoffDays) : 'Reply to this email with any questions.',
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

// Ruth undid a cancellation. The client already had the cancellation email, so this puts it right.
export async function sendRestoredEmail(booking: Booking) {
  await sendAll([
    {
      key: `booking-restored/${booking.id}/${Date.now()}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `Your appointment is back on: ${formatWhen(booking.start)}`,
        text: [
          `Sorry for the mix-up. Your appointment on ${formatWhen(booking.start)} was cancelled by mistake, and it's back on.`,
          summary(booking),
          'Please ignore the cancellation email. Reply to this email with any questions.',
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

export async function sendCancelledEmail(booking: Booking) {
  await sendAll([
    {
      key: `booking-cancelled/${booking.id}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `Your appointment was cancelled: ${formatWhen(booking.start)}`,
        text: [`Your appointment on ${formatWhen(booking.start)} was cancelled.`, 'Reply to this email with any questions.', site.name].join('\n\n'),
      },
    },
  ]);
}

export async function sendMovedEmail(booking: Booking) {
  await sendAll([
    {
      key: `booking-moved/${booking.id}/${booking.start}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `Your appointment moved: ${formatWhen(booking.start)}`,
        text: [`Your appointment has moved to ${formatWhen(booking.start)}.`, 'Reply to this email if that time doesn’t work.', site.name].join('\n\n'),
      },
    },
  ]);
}

// A client changed their style. Ruth hears so she can get the right hair ready; the client gets the new summary.
export async function sendStyleChangedEmails(booking: Booking, before: { styleLabel: string; totalCents: number }) {
  const { ruth } = settings();
  await sendAll([
    {
      key: `style-changed-ruth/${booking.id}/${booking.styleChangedAt ?? Date.now()}`,
      email: {
        to: ruth,
        reply_to: booking.clientEmail,
        subject: `Style changed: ${booking.clientName}, ${formatWhen(booking.start)}`,
        text: [
          `${booking.clientName} changed the style for their appointment on ${formatWhen(booking.start)}.`,
          `Was: ${before.styleLabel} (${formatCents(before.totalCents)} CAD)`,
          summary(booking),
          `Email: ${booking.clientEmail}\nPhone: ${booking.clientPhone}`,
          `See the booking: ${siteUrl()}/admin/schedule/${booking.id}/`,
        ].join('\n\n'),
      },
    },
    {
      key: `style-changed-client/${booking.id}/${booking.styleChangedAt ?? Date.now()}`,
      email: {
        to: booking.clientEmail,
        reply_to: ruth,
        subject: 'Your style was changed',
        text: [
          `Your appointment on ${formatWhen(booking.start)} is now for the style below.`,
          summary(booking),
          `See your booking: ${manageUrl(booking.id)}`,
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

// A client asked to move. Ruth decides on her schedule page; the client is told nothing has moved yet.
export async function sendRescheduleRequestEmails(booking: Booking) {
  const { ruth } = settings();
  const asked = booking.requestedStart!;
  await sendAll([
    {
      key: `reschedule-request-ruth/${booking.id}/${asked}`,
      email: {
        to: ruth,
        reply_to: booking.clientEmail,
        subject: `Reschedule request: ${booking.clientName}`,
        text: [
          `${booking.clientName} would like to move their appointment.`,
          `Booked for: ${formatWhen(booking.start)}\nAsking for: ${formatWhen(asked)}`,
          summary(booking),
          `Email: ${booking.clientEmail}\nPhone: ${booking.clientPhone}`,
          `Approve or decline on your schedule page: ${siteUrl()}/admin/schedule/`,
          'The time they asked for stays open to other clients until you approve.',
        ].join('\n\n'),
      },
    },
    {
      key: `reschedule-request-client/${booking.id}/${asked}`,
      email: {
        to: booking.clientEmail,
        reply_to: ruth,
        subject: 'Your reschedule request was sent',
        text: [
          `Thank you, ${booking.clientName}. We've asked ${site.owner} to move your appointment to ${formatWhen(asked)}.`,
          `Until ${site.owner} confirms, your appointment stays on ${formatWhen(booking.start)}. You'll get an email either way.`,
          `See your booking: ${manageUrl(booking.id)}`,
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

export async function sendRescheduleApprovedEmail(booking: Booking, from: string) {
  await sendAll([
    {
      key: `reschedule-approved/${booking.id}/${booking.start}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `Your appointment moved: ${formatWhen(booking.start)}`,
        text: [
          `${site.owner} approved your request. Your appointment has moved from ${formatWhen(from)} to ${formatWhen(booking.start)}.`,
          summary(booking),
          'Your deposit has moved with it. Reply to this email with any questions.',
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

export async function sendRescheduleDeclinedEmail(booking: Booking, reason: 'declined' | 'taken') {
  await sendAll([
    {
      key: `reschedule-declined/${booking.id}/${booking.requestedStart}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `About your reschedule request: ${formatWhen(booking.start)}`,
        text: [
          reason === 'taken'
            ? `Sorry, ${formatWhen(booking.requestedStart!)} was booked by someone else before ${site.owner} could approve your request.`
            : `Sorry, ${site.owner} can't move your appointment to ${formatWhen(booking.requestedStart!)}.`,
          `Your appointment stays on ${formatWhen(booking.start)}.`,
          `To ask for a different time: ${manageUrl(booking.id)}`,
          'Or reply to this email.',
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

export async function sendReminderEmail(booking: Booking) {
  await sendAll([
    {
      key: `booking-reminder/${booking.id}/${booking.start}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `See you tomorrow: ${formatWhen(booking.start)}`,
        text: [
          `Hi ${booking.clientName}, this is a reminder of your appointment with ${site.name}.`,
          summary(booking),
          'If something has come up, reply to this email as soon as you can.',
          `See your booking: ${manageUrl(booking.id)}`,
          site.name,
        ].join('\n\n'),
      },
    },
  ]);
}

// Should almost never happen: someone paid for a time after their hold had been released and retaken.
export async function sendConflictEmail(booking: Booking) {
  const { ruth } = settings();
  await sendAll([
    {
      key: `booking-conflict/${booking.id}`,
      email: {
        to: ruth,
        reply_to: booking.clientEmail,
        subject: `Action needed: paid deposit with no time, ${booking.clientName}`,
        text: [
          `${booking.clientName} paid a deposit for ${formatWhen(booking.start)}, but that time had already been taken.`,
          'Please contact them to choose another time, or refund the deposit in Stripe.',
          `Email: ${booking.clientEmail}\nPhone: ${booking.clientPhone}`,
        ].join('\n\n'),
      },
    },
  ]);
}

export async function sendContactEmail({ name, email, phone, message }: { name: string; email: string; phone: string; message: string }) {
  await sendAll([
    {
      key: `contact/${randomUUID()}`,
      email: {
        to: settings().ruth,
        reply_to: email,
        subject: `New message from ${name.replace(/\s+/g, ' ')}`,
        text: [`From: ${name}\nEmail: ${email}${phone ? `\nPhone: ${phone}` : ''}`, message, 'To answer, reply to this message.'].join('\n\n'),
      },
    },
  ]);
}

// The key stops Stripe's retries sending the same email twice. Resend remembers it for 24 hours.
async function send(apiKey: string, from: string, idempotencyKey: string, email: Email) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ from, ...email }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Resend returned ${response.status} for ${idempotencyKey}`);
}

// ---- Coupon emails

type CouponEmail = { code: string; label: string; forEveryone: boolean; endsOn: string | null; bannerText: string | null };

const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

// One email per person, sent 100 at a time through Resend's batch endpoint so it stays within its limits.
// Returns the addresses that went out. Every one carries its own unsubscribe link, as the law requires.
export async function sendCouponEmails(coupon: CouponEmail, people: { email: string; name: string }[], message: string) {
  const { apiKey, from, ruth } = settings();
  const { unsubscribeUrl } = await import('@/lib/unsubscribe');
  const link = `${siteUrl()}/appointments/?code=${encodeURIComponent(coupon.code)}`;
  const subject = coupon.forEveryone
    ? `${coupon.bannerText || coupon.label} at ${site.name}`
    : `A thank-you from ${site.owner}: ${coupon.label}`;

  const sent: string[] = [];
  for (let index = 0; index < people.length; index += 100) {
    const chunk = people.slice(index, index + 100);
    const emails = chunk.map((person) => ({
      from,
      to: person.email,
      reply_to: ruth,
      subject,
      text: [
        `Hi ${person.name.split(' ')[0] || 'there'},`,
        message.trim(),
        `Your code: ${coupon.code}\n${coupon.label} braids, locs and shop products${coupon.endsOn ? `, until ${longDate(coupon.endsOn)}` : ''}.`,
        `Book with it: ${link}`,
        site.name,
        `Don't want offers by email? Unsubscribe: ${unsubscribeUrl(person.email)}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
    }));
    const response = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        // The same people for the same code within a day go out once, even if the button is pressed twice.
        'Idempotency-Key': `coupon/${coupon.code}/${createHash('sha256').update(chunk.map((person) => person.email).join(',')).digest('hex').slice(0, 32)}`,
      },
      body: JSON.stringify(emails),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) break;
    sent.push(...chunk.map((person) => person.email));
  }
  return sent;
}

// A booking Ruth added herself. Only sent if she ticks "Email the client".
export async function sendManualBookingEmail(booking: Booking) {
  await sendAll([
    {
      key: `manual-booking/${booking.id}`,
      email: {
        to: booking.clientEmail,
        reply_to: settings().ruth,
        subject: `You're booked: ${formatWhen(booking.start)}`,
        text: [`Hi ${booking.clientName.split(' ')[0]}, ${site.owner} has booked you in.`, summary(booking), changeNote([booking], (await getSettings()).rescheduleCutoffDays), site.name].join('\n\n'),
      },
    },
  ]);
}

// Ruth's reply to a message from the Contact page. Replies to it come back to her own inbox.
export async function sendMessageReply(to: { email: string; name: string }, reply: string, original: string, replyId: string) {
  await sendAll([
    {
      key: `message-reply/${replyId}`,
      email: {
        to: to.email,
        reply_to: settings().ruth,
        subject: `Re: your message to ${site.name}`,
        text: [
          reply.trim(),
          `${site.owner}\n${site.name}`,
          `You wrote:\n${original
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n')}`,
        ].join('\n\n'),
      },
    },
  ]);
}

// ---- Waitlist emails

type WaitlistEmailEntry = {
  id: string;
  day: string;
  part: string;
  styleLabel: string;
  clientName: string;
  clientEmail: string;
  offeredStart: string | null;
  offerExpiresAt: Date | null;
  offerToken: string | null;
};

const untilTime = (date: Date) =>
  date.toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: site.timeZone }).replace(/\s?a\.m\./i, ' AM').replace(/\s?p\.m\./i, ' PM');

// On a developer's machine without email keys, the email goes to the server log so the waitlist can be tested.
async function sendWaitlist(key: string, email: Email) {
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== 'production') {
    console.info(`Email to ${email.to}: ${email.subject}\n${email.text}`);
    return;
  }
  await sendAll([{ key, email: { ...email, reply_to: settings().ruth } }]);
}

export async function sendWaitlistJoinedEmail(entry: WaitlistEmailEntry) {
  await sendWaitlist(`waitlist-joined/${entry.id}/${entry.day}`, {
    to: entry.clientEmail,
    subject: `You're on the waitlist for ${formatDay(`${entry.day}T00:00`)}`,
    text: [
      `Hi ${entry.clientName.split(' ')[0]},`,
      `You're on the waitlist for ${formatDay(`${entry.day}T00:00`)} (${entry.styleLabel}).`,
      `If a time opens, we'll email you and hold it for you for a couple of hours.`,
      `To leave the waitlist: ${siteUrl()}/waitlist/leave/${entry.id}/`,
      site.name,
    ].join('\n\n'),
  });
}

export async function sendWaitlistOfferEmail(entry: WaitlistEmailEntry) {
  if (!entry.offeredStart || !entry.offerToken || !entry.offerExpiresAt) return;
  await sendWaitlist(`waitlist-offer/${entry.id}/${entry.offeredStart}`, {
    to: entry.clientEmail,
    subject: `A time opened: ${formatWhen(entry.offeredStart)}`,
    text: [
      `Hi ${entry.clientName.split(' ')[0]},`,
      `A time opened on the day you wanted: ${formatWhen(entry.offeredStart)}.`,
      `It's held for you until ${untilTime(entry.offerExpiresAt)}. Book it here:\n${siteUrl()}/waitlist/${entry.offerToken}/`,
      `If you don't book by then, it goes to the next person waiting. You'll stay on the waitlist.`,
      `To leave the waitlist: ${siteUrl()}/waitlist/leave/${entry.id}/`,
      site.name,
    ].join('\n\n'),
  });
}
