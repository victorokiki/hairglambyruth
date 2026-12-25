// What a booking has been paid and what's still owed. Safe for the browser: no database here.
// Paid = the deposit, anything paid online since, and what Ruth recorded at the appointment.

type Money = { totalCents: number; depositCents: number; onlinePaidCents?: number; balancePaidCents: number };

export const paidCents = (booking: Money) => booking.depositCents + (booking.onlinePaidCents ?? 0) + booking.balancePaidCents;

export const balanceDue = (booking: Money) => Math.max(0, booking.totalCents - paidCents(booking));

// The same sum for SQL, so lists and totals in the database agree with the pages.
export const BALANCE_SQL = 'totalCents - depositCents - onlinePaidCents - balancePaidCents';
