import { formatCents } from '@/data/services';
import { balanceDue } from '@/lib/balance';
import type { Booking } from '@/lib/schedule';

// The style, extras and money for one booking, as a list of label and value rows.
// Ruth's page lists what was paid at the appointment and what's still to pay in its own payment
// section, so it passes forAdmin to leave those out here and use her two-decimal money format.
export default function BookingDetails({
  booking,
  forAdmin = false,
  money = formatCents,
}: {
  booking: Booking;
  forAdmin?: boolean;
  money?: (cents: number) => string;
}) {
  const rows: [string, string][] = [
    ['Style', booking.styleLabel],
    ...(booking.addOns.length ? [['Extras', booking.addOns.join(', ')] as [string, string]] : []),
    ...(booking.discountCents ? [[`Discount (${booking.couponCode})`, `−${money(booking.discountCents)} CAD`] as [string, string]] : []),
    ['Deposit paid', `${money(booking.depositCents)} CAD`],
    ...(booking.onlinePaidCents > 0 ? [['Paid online since', `${money(booking.onlinePaidCents)} CAD`] as [string, string]] : []),
    ['Visit total', `${money(booking.totalCents)} CAD`],
    ...(!forAdmin && booking.balancePaidCents > 0 ? [['Paid at appointment', `${money(booking.balancePaidCents)} CAD`] as [string, string]] : []),
    ...(!forAdmin ? [['Balance remaining', `${money(balanceDue(booking))} CAD`] as [string, string]] : []),
  ];
  return (
    <dl className="grid gap-2">
      {rows.map(([label, value], index) => {
        // The balance, last on the client's list, is the line that matters.
        const strong = !forAdmin && index === rows.length - 1;
        return (
          <div key={label} className={`flex justify-between gap-4 ${strong ? 'font-semibold' : ''}`}>
            <dt className={`shrink-0 ${strong ? 'font-semibold' : 'text-soft'}`}>{label}</dt>
            <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
