import { DEPOSIT_RATE, formatCents } from '@/data/services';

// Shared by the cart, which shows the discount, and checkout, which charges it, so they always agree.
// Nothing here touches the database.

export type CouponTerms = { code: string; kind: 'percent' | 'amount'; value: number };

export const CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;
export const normalizeCode = (code: unknown) => String(code ?? '').trim().toUpperCase();

export const describeDiscount = ({ kind, value }: Pick<CouponTerms, 'kind' | 'value'>) =>
  kind === 'percent' ? `${value}% off` : `${formatCents(value)} off`;

// A percentage comes off the visit and products alike. A dollar amount comes off the visit first,
// then any products. The deposit is always worked out from the visit's new total.
export function applyCoupon(visitCents: number, productsCents: number, coupon: CouponTerms | null) {
  let visitOff = 0;
  let productsOff = 0;
  if (coupon?.kind === 'percent') {
    const rate = Math.min(Math.max(coupon.value, 0), 100) / 100;
    visitOff = Math.round(visitCents * rate);
    productsOff = Math.round(productsCents * rate);
  } else if (coupon?.kind === 'amount') {
    visitOff = Math.min(coupon.value, visitCents);
    productsOff = Math.min(coupon.value - visitOff, productsCents);
  }
  const visitTotal = visitCents - visitOff;
  const productsTotal = productsCents - productsOff;
  const deposit = Math.round(visitTotal * DEPOSIT_RATE);
  return { visitOff, productsOff, discount: visitOff + productsOff, visitTotal, productsTotal, deposit, payNow: deposit + productsTotal };
}
