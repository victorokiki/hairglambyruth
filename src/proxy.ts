import { type NextRequest, NextResponse } from 'next/server';
import { pausedPage } from '@/lib/paused-page';
import { isSuspended } from '@/lib/platform';

// Runs before every page. While the super admin has the salon paused, pages for new business show the
// paused page instead. Everything a client who already paid needs stays open, and so does the admin.
const STAYS_OPEN = [
  '/admin',
  '/account',
  '/booking',
  '/cart/confirmed',
  '/contact',
  '/cookies',
  '/forgot-password',
  '/login',
  '/privacy',
  '/refunds',
  '/reset-password',
  '/terms',
  '/unsubscribe',
  '/waitlist/leave',
];

export async function proxy(request: NextRequest) {
  if (!(await isSuspended())) return NextResponse.next();
  const path = request.nextUrl.pathname.replace(/\/$/, '') || '/';
  if (STAYS_OPEN.some((open) => path === open || path.startsWith(`${open}/`))) return NextResponse.next();
  // 503 tells search engines it's temporary, so the salon keeps its place in their results.
  return new NextResponse(pausedPage(), {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '86400' },
  });
}

// Pages only: not the site's own files, pictures or /api/.
export const config = { matcher: ['/((?!api/|_next/|.*\\..*).*)'] };
