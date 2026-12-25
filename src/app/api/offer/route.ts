import { NextResponse } from 'next/server';
import { getBannerOffer } from '@/lib/coupons';

export const dynamic = 'force-dynamic';

// The offer for the floating bar at the bottom of public pages, or null. Only public codes are shown.
export async function GET() {
  try {
    const offer = await getBannerOffer();
    return NextResponse.json({ offer }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch {
    return NextResponse.json({ offer: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
