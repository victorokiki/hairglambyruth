import Link from 'next/link';
import { formatAmount } from '@/data/services';
import { balanceLeft } from '@/lib/admin';
import type { Booking } from '@/lib/schedule';
import { formatTime, formatWhen } from '@/lib/schedule-time';

// What's been paid, in words. Quiet text, because most bookings are fine.
export function paymentText(booking: Booking) {
  const left = balanceLeft(booking);
  if (left === 0) return 'Paid in full';
  if (booking.depositCents === 0) return `${formatAmount(left)} to pay, no deposit`;
  return `${formatAmount(left)} balance`;
}

export function PaymentPill({ booking }: { booking: Booking }) {
  return <span className="text-sm text-soft">{paymentText(booking)}</span>;
}

// Only a no-show gets a mark: it's the one outcome Ruth needs to notice.
export function OutcomePill({ booking }: { booking: Booking }) {
  if (booking.outcome === 'no-show') return <span className="status-pill" data-status="no-show">No-show</span>;
  if (booking.outcome === 'completed') return <span className="text-sm text-soft">Completed</span>;
  return null;
}

// One appointment in a list. The whole row opens its details.
export default function BookingRow({ booking, showDate = false }: { booking: Booking; showDate?: boolean }) {
  const notes = [paymentText(booking), booking.outcome === 'completed' ? 'completed' : null, booking.source === 'manual' ? 'booked by you' : null]
    .filter(Boolean)
    .join(', ');
  return (
    <li>
      <Link
        className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 py-3 text-ink no-underline"
        href={`/admin/schedule/${booking.id}/`}
      >
        <span className="font-medium tabular-nums">{showDate ? formatWhen(booking.start).replace(' at ', ', ') : formatTime(booking.start)}</span>
        <span className="min-w-0">
          <span className="block font-medium">{booking.clientName}</span>
          <span className="block">{booking.styleLabel}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm text-soft">{notes}</span>
            {booking.outcome === 'no-show' && <span className="status-pill" data-status="no-show">No-show</span>}
            {booking.requestedStart && <span className="status-pill" data-status="pending">Asked to move</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}
