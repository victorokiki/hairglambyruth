import type { RowDataPacket } from 'mysql2/promise';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { approveRequest, cancelAppointment, declineRequest, markOutcome, markPaidInFull, moveAppointment, recordPayment } from '@/app/admin/schedule/actions';
import { ChevronRight, Mail, Phone, UserRound } from 'lucide-react';
import { OutcomePill } from '@/components/admin/BookingRow';
import { Icon } from '@/components/icons';
import ConfirmButton from '@/components/admin/ConfirmButton';
import ScheduleNotice from '@/components/admin/ScheduleNotice';
import { privateMeta } from '@/components/auth/AuthPage';
import BookingDetails from '@/components/BookingDetails';
import { formatAmount } from '@/data/services';
import { balanceLeft, methodLabel, PAYMENT_METHODS } from '@/lib/admin';
import { db } from '@/lib/db';
import { field, fieldLabel } from '@/lib/forms';
import { getBooking } from '@/lib/schedule';
import { formatDay, formatTime, formatWhen, nowAtSalon } from '@/lib/schedule-time';

export const metadata = privateMeta('Appointment');

const ID = /^[0-9a-f-]{36}$/;
const panel = 'glass glass-dim glass-pad';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string; undo?: string }> };

export default async function AppointmentPage({ params, searchParams }: Props) {
  const [{ id }, { message, undo }] = await Promise.all([params, searchParams]);
  if (!ID.test(id)) notFound();
  const booking = await getBooking(id);
  if (!booking || booking.status === 'held') notFound();

  const back = `/admin/schedule/${id}/`;
  const [orders] = await db().query<RowDataPacket[]>(
    "SELECT stripeSessionId FROM shop_order WHERE status = 'paid' AND JSON_CONTAINS(bookingIds, JSON_QUOTE(?)) LIMIT 1",
    [id],
  );
  const stripeSession = orders[0]?.stripeSessionId as string | undefined;
  const confirmed = booking.status === 'confirmed';
  const started = booking.start <= nowAtSalon();
  const left = balanceLeft(booking);
  const clientLink = `/admin/clients/${encodeURIComponent(booking.clientEmail.toLowerCase())}/`;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <p>
        <Link className="back-link" href={`/admin/schedule/?day=${booking.start.slice(0, 10)}`}>Appointments</Link>
      </p>
      <div>
        <h1 className="admin-title">
          <Link className="text-ink" href={clientLink}>
            {booking.clientName}
          </Link>
        </h1>
        <p className="text-[1.125rem]">
          {formatDay(booking.start)}, {formatTime(booking.start)}
        </p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {!confirmed && <span className="status-pill" data-status="cancelled">Cancelled</span>}
          <OutcomePill booking={booking} />
          {booking.source === 'manual' && <span className="text-sm text-soft">Booked by you</span>}
        </p>
      </div>

      <ScheduleNotice message={message} undo={undo} back={back} />

      {/* Contact: one row each, icon, value, aligned like the appointment panel. */}
      <section className={panel} aria-label="Contact">
        <ul className="sheet-list !border-t-0">
          {booking.clientPhone && (
            <li>
              <Icon icon={Phone} />
              <a className="min-w-0 flex-1 text-ink" href={`tel:${booking.clientPhone.replace(/[^\d+]/g, '')}`}>
                {booking.clientPhone}
              </a>
            </li>
          )}
          <li>
            <Icon icon={Mail} />
            <a className="min-w-0 flex-1 text-ink" href={`mailto:${booking.clientEmail}`}>
              {booking.clientEmail}
            </a>
          </li>
          <li>
            <Icon icon={UserRound} />
            <Link className="min-w-0 flex-1 text-ink" href={clientLink}>
              Client history
            </Link>
            <Icon icon={ChevronRight} size="button" />
          </li>
        </ul>
        {booking.notes && (
          <div className="sheet-note mt-3">
            <p className="sheet-label">Client’s notes</p>
            <p>{booking.notes}</p>
          </div>
        )}
      </section>

      {confirmed && booking.requestedStart && (
        <section className={panel} aria-labelledby="request-title">
          <h2 id="request-title" className="admin-h2">
            They asked to move to {formatWhen(booking.requestedStart)}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <form action={approveRequest.bind(null, id, back)}>
              <button className="btn" type="submit">
                Approve
              </button>
            </form>
            <ConfirmButton
              action={declineRequest.bind(null, id, back)}
              question={`Decline ${booking.clientName}'s request? Their appointment stays on ${formatWhen(booking.start)}, and they'll be emailed.`}
            >
              Decline
            </ConfirmButton>
          </div>
        </section>
      )}

      <section className={panel} aria-labelledby="money-title">
        <h2 id="money-title" className="mb-3 admin-h2">
          Visit and payment
        </h2>
        {booking.styleChangedAt && (
          <p className="mb-3 text-[0.9375rem] text-soft">Client changed the style on {formatWhen(booking.styleChangedAt)}.</p>
        )}
        {booking.bookedBy && (
          <p className="mb-3 text-[0.9375rem] text-soft">Booked from the admin by {booking.bookedBy}.</p>
        )}
        <BookingDetails booking={booking} forAdmin money={formatAmount} />
        <dl className="mt-3 grid gap-2 border-t border-ink/18 pt-3">
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Deposit paid by</dt>
            <dd>{methodLabel[booking.depositMethod] ?? booking.depositMethod}</dd>
          </div>
          {booking.balancePaidCents > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-soft">Paid at the appointment</dt>
              <dd>
                {formatAmount(booking.balancePaidCents)} CAD, {methodLabel[booking.balanceMethod ?? 'other']}
                {booking.balanceRecordedBy && `, recorded by ${booking.balanceRecordedBy}`}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4 font-medium">
            <dt>Still to pay</dt>
            <dd>{left === 0 ? <span className="status-pill" data-status="completed">Paid in full</span> : `${formatAmount(left)} CAD`}</dd>
          </div>
        </dl>
        {confirmed && left > 0 && (
          // The quick way when they paid everything that was left, outside Stripe.
          <form className="mt-4 grid gap-3 border-t border-ink/18 pt-4 sm:grid-cols-[1fr_auto] sm:items-end" action={markPaidInFull.bind(null, id, back)}>
            <label className={fieldLabel}>
              They paid the {formatAmount(left)} CAD left by
              <select className={field} name="method" defaultValue="cash">
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {methodLabel[method]}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">
              Mark paid in full
            </button>
          </form>
        )}
        {confirmed && (
          <form className="mt-4 grid gap-3 border-t border-ink/18 pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" action={recordPayment.bind(null, id, back)}>
            <p className="text-[0.9375rem] text-soft sm:col-span-3">Different amount? Enter the total paid.</p>
            <label className={fieldLabel}>
              Paid at the appointment ($)
              <input
                className={field}
                type="number"
                name="amount"
                min={0}
                step={0.01}
                inputMode="decimal"
                defaultValue={((booking.balancePaidCents || left) / 100).toFixed(2)}
                required
              />
            </label>
            <label className={fieldLabel}>
              How they paid
              <select className={field} name="method" defaultValue={booking.balanceMethod ?? 'cash'}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {methodLabel[method]}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">
              Save payment
            </button>
          </form>
        )}
        {stripeSession && (
          <p className="mt-4 text-sm">
            Paid online.{' '}
            <a href={`https://dashboard.stripe.com/search?query=${encodeURIComponent(stripeSession)}`} target="_blank" rel="noopener">
              View or refund it in Stripe
            </a>
          </p>
        )}
      </section>

      {confirmed && (
        <section className={panel} aria-labelledby="outcome-title">
          <h2 id="outcome-title" className="admin-h2">
            How it went
          </h2>
          {!started && booking.outcome !== 'completed' && (
            <p className="mt-2 text-soft">Finished early? Mark it completed to free the time.</p>
          )}
          {(
            <div className="mt-3 flex flex-wrap gap-3">
              {booking.outcome !== 'completed' && (
                <form action={markOutcome.bind(null, id, 'completed', back)}>
                  <button className="btn" type="submit">
                    Completed
                  </button>
                </form>
              )}
              {started && booking.outcome !== 'no-show' && (
                <form action={markOutcome.bind(null, id, 'no-show', back)}>
                  <button className="btn btn-outline" type="submit">
                    No-show
                  </button>
                </form>
              )}
              {booking.outcome && (
                <form action={markOutcome.bind(null, id, null, back)}>
                  <button className="text-action" type="submit">
                    Clear
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      )}

      {confirmed && !started && booking.outcome !== 'completed' && (
        <section className={panel} aria-labelledby="change-title">
          <h2 id="change-title" className="admin-h2">
            Move or cancel
          </h2>
          <form className="mt-3 flex flex-wrap items-end gap-3" action={moveAppointment.bind(null, id, back)}>
            <label className={`${fieldLabel} !w-auto`}>
              New date
              <input className={field} type="date" name="date" required />
            </label>
            <label className={`${fieldLabel} !w-auto`}>
              New time
              <input className={field} type="time" name="time" step={900} required />
            </label>
            <button className="btn btn-outline" type="submit">
              Move
            </button>
          </form>
          <p className="mt-2 text-sm text-soft">The client is emailed the new time.</p>
          <div className="mt-4 border-t border-ink/18 pt-3">
            <ConfirmButton
              action={cancelAppointment.bind(null, id, back)}
              question={`Cancel ${booking.clientName}'s appointment on ${formatWhen(booking.start)}? They'll be emailed.`}
            >
              Cancel appointment
            </ConfirmButton>
          </div>
        </section>
      )}
    </div>
  );
}
