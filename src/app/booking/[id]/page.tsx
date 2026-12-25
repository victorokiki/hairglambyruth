import Link from 'next/link';
import AppointmentLocation from '@/components/AppointmentLocation';
import { openBooking } from '@/app/booking/[id]/access';
import { undoClientAction, withdrawRequest } from '@/app/booking/[id]/actions';
import Notice from '@/components/Notice';
import { canUndo } from '@/lib/undo';
import { privateMeta } from '@/components/auth/AuthPage';
import BookingDetails from '@/components/BookingDetails';
import RescheduleForm from '@/components/RescheduleForm';
import { site } from '@/data/site';
import { getOpenDays } from '@/lib/schedule';
import { formatDay, formatTime, formatWhen, rescheduleBlock, timesLabel } from '@/lib/schedule-time';
import { daysLabel, getSettings, rulesOf } from '@/lib/settings';
import { currentUserIfAvailable } from '@/lib/session';
import { balanceDue } from '@/lib/balance';
import { formatCents } from '@/data/services';
import { styleBlock } from '@/lib/style-change';
import ClientTabs from '@/components/ClientTabs';

export const metadata = privateMeta('Your booking');

const blockedText = (cutoff: string, moves: string) => ({
  cancelled: `This booking was cancelled. If you think that’s a mistake, please contact ${site.owner}.`,
  past: 'This appointment has already happened. Thank you for coming.',
  'too-late': `Your appointment is less than ${cutoff} away, so changes go through ${site.owner} directly. Please get in touch.`,
  'used-up': `This booking has already been moved ${moves}, so any other change goes through ${site.owner} directly.`,
});

const results: Record<string, { text: string; bad?: boolean }> = {
  requested: { text: `Request sent. ${site.owner} will confirm by email, and your appointment stays as it is until then.` },
  'requested-no-email': {
    text: `Request sent to ${site.owner}’s schedule, but we couldn’t send the emails. Your appointment stays as it is until it’s confirmed.`,
    bad: true,
  },
  withdrawn: { text: 'Request withdrawn. Your appointment stays as it is.' },
  undone: { text: 'Undone.' },
  'undo-taken': { text: 'That can’t be undone: the time you asked for isn’t open any more. Choose another below.', bad: true },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
  missing: { text: 'We couldn’t find this booking.', bad: true },
  'style-changed': { text: `Style changed. Your balance has been updated, and ${site.owner} has been told.` },
  'style-locked': { text: 'That can’t be undone: the appointment has already happened.', bad: true },
  paying: { text: 'Thank you. Your payment is being confirmed, and your balance updates in a minute or two.' },
  'pay-cancelled': { text: 'Payment cancelled. Nothing was charged.' },
  'pay-failed': { text: 'We couldn’t open the payment page. Try again, or pay at your appointment.', bad: true },
  'pay-closed': { text: 'This appointment has already happened, so it can’t be paid online.', bad: true },
  'nothing-due': { text: 'There’s nothing left to pay online.' },
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ key?: string; result?: string; undo?: string }> };

export default async function BookingPage({ params, searchParams }: Props) {
  const [{ id }, { key, result, undo }] = await Promise.all([params, searchParams]);
  const booking = await openBooking(id, key);

  if (!booking) {
    return (
      <section className="py-[clamp(2rem,5vw,4rem)]">
        <div className="wrap max-w-[40rem]">
          <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">We couldn’t open this booking</h1>
          <p className="mt-4">
            Use the link in your confirmation email, or log in with the email address you booked with. You can also message {site.owner} on{' '}
            <a href={site.instagram}>Instagram</a>.
          </p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link className="btn" href="/login/">
              Log in
            </Link>
          </p>
        </div>
      </section>
    );
  }

  const bookingKey = typeof key === 'string' ? key : '';
  const settings = await getSettings();
  const cutoff = daysLabel(settings.rescheduleCutoffDays);
  const blocked = blockedText(cutoff, timesLabel(settings.maxReschedules));
  if (settings.maxReschedules === 0) blocked['used-up'] = `To change your appointment, please contact ${site.owner} directly.`;
  const block = rescheduleBlock(booking, rulesOf(settings));
  const pending = !block && booking.requestedStart;
  let days = null;
  if (!block && !pending) {
    try {
      days = await getOpenDays();
    } catch {
      console.error('Could not load open times for rescheduling.');
    }
  }
  const signedIn = Boolean(await currentUserIfAvailable());
  const notice = result ? results[result] : undefined;
  const undoable = typeof undo === 'string' && (await canUndo(undo, `booking:${booking.id}`)) ? undo : null;

  return (
    <section className="py-[clamp(2rem,5vw,4rem)]">
      <div className="wrap grid max-w-[40rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
        {signedIn && (
          <Link className="back-link -mb-3 justify-self-start" href="/account/">
            Back
          </Link>
        )}
        <h1 className="text-[clamp(1.875rem,4.5vw,2.75rem)]">Your booking</h1>

        {notice && (
          <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoClientAction.bind(null, booking.id, bookingKey, undoable) : undefined} />
        )}

        <div className="glass glass-dim glass-pad">
          <p className="text-soft">{booking.status === 'cancelled' ? 'Was booked for' : 'Booked for'}</p>
          <p className="text-[1.375rem] font-medium">{formatDay(booking.start)}</p>
          <p className="text-[1.125rem]">{formatTime(booking.start)}</p>
          {booking.status === 'confirmed' && <AppointmentLocation address={settings.appointmentAddress} homeService={booking.addOns.includes('Home Service')} />}
          <div className="mt-5 border-t border-ink/18 pt-4">
            <BookingDetails booking={booking} />
          </div>
        </div>

        {(() => {
          const locked = styleBlock(booking);
          const due = balanceDue(booking);
          const query = bookingKey ? `?key=${encodeURIComponent(bookingKey)}` : '';
          if (locked === 'cancelled') return null;
          return (
            <section className="glass glass-dim glass-pad" aria-labelledby="style-title">
              <h2 id="style-title" className="text-[1.25rem]">
                Your style and balance
              </h2>
              {locked ? (
                <p className="mt-2">This appointment has already happened, so its style can’t be changed.</p>
              ) : (
                <>
                  <p className="mt-2 text-[0.9375rem] text-soft">
                    What you’ve paid counts toward the new total.
                  </p>
                  <Link className="btn btn-outline mt-4" href={`/booking/${booking.id}/style/${query}`}>
                    Change style
                  </Link>
                  {due >= 50 && (
                    <form className="mt-5 border-t border-ink/18 pt-4" action="/api/booking-balance/" method="post">
                      <input type="hidden" name="id" value={booking.id} />
                      <input type="hidden" name="key" value={bookingKey} />
                      <p>
                        <b>{formatCents(due)} CAD</b> left to pay. Pay it now, or at your appointment.
                      </p>
                      <button className="btn mt-3" type="submit">
                        Pay {formatCents(due)} now
                      </button>
                    </form>
                  )}
                </>
              )}
            </section>
          );
        })()}

        {block && <p>{blocked[block]}</p>}

        {pending && (
          <section className="glass glass-dim glass-pad" aria-labelledby="request">
            <h2 id="request" className="text-[1.25rem]">
              Waiting for {site.owner}
            </h2>
            <p className="mt-2">
              You asked to move to <b>{formatWhen(booking.requestedStart!)}</b>. Your appointment stays on {formatWhen(booking.start)} until{' '}
              {site.owner} confirms, and you’ll get an email either way.
            </p>
            <form className="mt-4" action={withdrawRequest.bind(null, booking.id, bookingKey)}>
              <button className="btn btn-outline" type="submit">
                Withdraw request
              </button>
            </form>
          </section>
        )}

        {!block && !pending && (
          <section className="glass glass-dim glass-pad" aria-labelledby="new-time">
            <h2 id="new-time" className="text-[1.25rem]">
              Choose the time you’d like
            </h2>
            <p className="text-[0.9375rem] text-soft">
              {site.owner} confirms every change. Your appointment stays as it is until then, and your deposit moves with it. You can ask up to{' '}
              {cutoff} before your appointment, and a booking can be moved {timesLabel(settings.maxReschedules)}.
            </p>
            {days === null && (
              <p role="alert" className="mt-3 font-medium text-alert">
                We couldn’t load open times. Please refresh the page and try again.
              </p>
            )}
            {days?.length === 0 && (
              <p className="mt-3">
                There are no other open times right now. Message {site.owner} on <a href={site.instagram}>Instagram</a> for help.
              </p>
            )}
            {days && days.length > 0 && <RescheduleForm id={booking.id} bookingKey={bookingKey} days={days} />}
          </section>
        )}

        <p>
          To cancel, or for anything else, reply to your confirmation email or message {site.owner} on <a href={site.instagram}>Instagram</a>.
        </p>
        <p className="flex flex-wrap gap-3">
          <Link className="btn btn-outline" href={signedIn ? '/account/' : '/'}>
            {signedIn ? 'Back to your account' : 'Back to home'}
          </Link>
        </p>
      </div>
      <ClientTabs active="overview" />
    </section>
  );
}
