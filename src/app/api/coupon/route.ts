import { NextResponse } from 'next/server';
import { describeDiscount } from '@/lib/coupon-math';
import { checkCoupon, couponMessages } from '@/lib/coupons';

export const dynamic = 'force-dynamic';

// Lets the cart show a discount before paying. Checkout checks the code again, so this only previews.
// It answers only "yes, this much off" or why not, never who a code was given to.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.code !== 'string' || body.code.length > 40) {
    return NextResponse.json({ error: couponMessages.unknown }, { status: 400 });
  }
  try {
    const result = await checkCoupon(body.code, typeof body.email === 'string' ? body.email.slice(0, 255) : '');
    if ('problem' in result) return NextResponse.json({ error: couponMessages[result.problem], problem: result.problem }, { status: 200 });
    const { code, kind, value } = result.coupon;
    return NextResponse.json({ code, kind, value, label: describeDiscount(result.coupon) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('Could not check a coupon code.');
    return NextResponse.json({ error: 'We couldn’t check that code right now. Please try again.' }, { status: 503 });
  }
}
