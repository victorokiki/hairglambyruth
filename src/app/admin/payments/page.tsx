import { requireAdmin } from '@/lib/session';
import Link from 'next/link';
import { privateMeta } from '@/components/auth/AuthPage';
import { formatAmount } from '@/data/services';
import { markPaidInFull } from '@/app/admin/schedule/actions';
import ScheduleNotice from '@/components/admin/ScheduleNotice';
import { balanceLeft, getBalancesDue, getPayments, methodLabel, PAYMENT_METHODS } from '@/lib/admin';
import { field } from '@/lib/forms';

const PAGE = '/admin/payments/';
import { formatWhen, nowAtSalon } from '@/lib/schedule-time';

export const metadata = privateMeta('Payments');

const MONTH = /^\d{4}-\d{2}$/;

const monthName = (month: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));

const shiftMonth = (month: string, by: number) => {
  const date = new Date(`${month}-15T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
};

const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

const kindLabel = { deposit: 'Deposit', balance: 'At appointment', products: 'Products' };

export default async function Payments({ searchParams }: { searchParams: Promise<{ month?: string; message?: string; undo?: string }> }) {
  // Ruth only. Her team gets "not found".
  await requireAdmin();
  const { month: asked, message, undo } = await searchParams;
  const thisMonth = nowAtSalon().slice(0, 7);
  const month = typeof asked === 'string' && MONTH.test(asked) && asked <= thisMonth ? asked : thisMonth;
  const [payments, due] = await Promise.all([getPayments(month), getBalancesDue()]);
  const now = nowAtSalon();
  const overdue = due.filter((booking) => booking.start < now);
  const upcoming = due.filter((booking) => booking.start >= now);
  const sum = (kind?: string) => payments.filter((payment) => !kind || payment.kind === kind).reduce((total, payment) => total + payment.cents, 0);

  return (
    <div className="grid max-w-[64rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Payments</h1>
        <p className="text-soft">Refunds for online payments are done in Stripe.</p>
      </div>

      <ScheduleNotice message={message} undo={undo} back={PAGE} />

      <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Months">
        <Link className="btn btn-outline" href={`/admin/payments/?month=${shiftMonth(month, -1)}`}>
          Previous month
        </Link>
        <p className="font-medium">{monthName(month)}</p>
        {month < thisMonth ? (
          <Link className="btn btn-outline" href={`/admin/payments/?month=${shiftMonth(month, 1)}`}>
            Next month
          </Link>
        ) : (
          <span />
        )}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <p className="stat glass glass-dim">
          <span>Collected</span>
          <b>{formatAmount(sum())}</b>
        </p>
        <p className="stat glass glass-dim">
          <span>Deposits</span>
          <b>{formatAmount(sum('deposit'))}</b>
        </p>
        <p className="stat glass glass-dim">
          <span>At appointments</span>
          <b>{formatAmount(sum('balance'))}</b>
        </p>
        <p className="stat glass glass-dim">
          <span>Products</span>
          <b>{formatAmount(sum('products'))}</b>
        </p>
      </div>

      {overdue.length > 0 && (
        <section className="glass glass-dim glass-pad" aria-labelledby="overdue-title">
          <h2 id="overdue-title" className="admin-h2">
            Unpaid balances
          </h2>
          <ul className="mt-2 divide-y divide-ink/18">
            {overdue.map((booking) => (
              <li key={booking.id} className="py-3">
                <Link className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-ink" href={`/admin/schedule/${booking.id}/`}>
                  <span>
                    <b>{booking.clientName}</b>, {formatWhen(booking.start)}
                  </span>
                  <span className="status-pill" data-status="pending">{formatAmount(balanceLeft(booking))} owing</span>
                </Link>
                <form className="mt-2 flex flex-wrap items-center gap-2" action={markPaidInFull.bind(null, booking.id, PAGE)}>
                  <label className="sr-only" htmlFor={`method-${booking.id}`}>
                    How {booking.clientName} paid
                  </label>
                  <select id={`method-${booking.id}`} className={`${field} !w-auto`} name="method" defaultValue="cash">
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {methodLabel[method]}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn-outline" type="submit">
                    Paid in full
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="glass glass-dim glass-pad" aria-labelledby="in-title">
        <h2 id="in-title" className="admin-h2">
          Money in, {monthName(month)}
        </h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-soft">Nothing recorded this month.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink/18">
            {payments.map((payment) => (
              <li key={payment.key} className="grid grid-cols-[3.75rem_minmax(0,1fr)_auto] items-start gap-x-3 py-3">
                <span className="text-soft tabular-nums">{shortDate(payment.date)}</span>
                <span className="min-w-0">
                  <Link className="font-medium" href={`/admin/clients/${encodeURIComponent(payment.clientEmail.toLowerCase())}/`}>
                    {payment.clientName}
                  </Link>
                  <span className="block">{payment.what}</span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    <span className="text-soft">
                      {kindLabel[payment.kind]}, {(methodLabel[payment.method] ?? payment.method).toLowerCase()}
                    </span>
                    {payment.stripeSessionId && (
                      <a
                        href={`https://dashboard.stripe.com/search?query=${encodeURIComponent(payment.stripeSessionId)}`}
                        target="_blank"
                        rel="noopener"
                      >
                        In Stripe
                      </a>
                    )}
                    {payment.bookingId && (
                      <Link href={`/admin/schedule/${payment.bookingId}/`}>
                        Appointment
                      </Link>
                    )}
                  </span>
                </span>
                <span className="font-medium tabular-nums">{formatAmount(payment.cents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="glass glass-dim glass-pad" aria-labelledby="due-title">
        <h2 id="due-title" className="admin-h2">
          Upcoming balances
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 text-soft">Nothing to collect.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink/18">
            {upcoming.map((booking) => (
              <li key={booking.id}>
                <Link className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 text-ink" href={`/admin/schedule/${booking.id}/`}>
                  <span>
                    <b>{booking.clientName}</b>, {formatWhen(booking.start)}
                  </span>
                  <span className="font-medium">{formatAmount(balanceLeft(booking))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
