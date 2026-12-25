import Link from 'next/link';
import Dismissible from '@/components/Dismissible';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import RecipientPicker from '@/components/admin/RecipientPicker';
import { privateMeta } from '@/components/auth/AuthPage';
import { sendCouponEmails } from '@/lib/booking-email';
import { describeDiscount } from '@/lib/coupon-math';
import { getCoupon, isRunning, listRecipients, recordCouponEmails } from '@/lib/coupons';
import { requireAdmin, requireFeature } from '@/lib/session';

export const metadata = privateMeta('Email a coupon');

const MAX_AT_ONCE = 500;

async function sendCoupon(id: string, form: FormData) {
  'use server';
  await requireAdmin();
  await requireFeature('coupons');
  const coupon = await getCoupon(id);
  if (!coupon) notFound();
  const page = `/admin/coupons/${id}/send/`;

  // Only people on Ruth's list who haven't unsubscribed, whatever the form sent.
  const wanted = new Set(form.getAll('emails').map((email) => String(email).toLowerCase()));
  const people = (await listRecipients(id)).filter((person) => wanted.has(person.email) && !person.optedOut).slice(0, MAX_AT_ONCE);
  if (people.length === 0) redirect(`${page}?message=none`);

  let sent: string[] = [];
  try {
    sent = await sendCouponEmails(
      { code: coupon.code, label: describeDiscount(coupon), forEveryone: coupon.forEveryone, endsOn: coupon.endsOn, bannerText: coupon.bannerText },
      people,
      String(form.get('message') ?? '').slice(0, 600),
    );
  } catch {
    console.error(`Could not email coupon ${coupon.code}.`);
  }
  await recordCouponEmails(id, sent);
  revalidatePath(page);
  redirect(`${page}?message=${sent.length === people.length ? 'sent' : sent.length ? 'partly' : 'failed'}&count=${sent.length}`);
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string; count?: string }> };

export default async function SendCoupon({ params, searchParams }: Props) {
  await requireAdmin();
  await requireFeature('coupons');
  const [{ id }, { message, count }] = await Promise.all([params, searchParams]);
  const coupon = await getCoupon(id);
  if (!coupon) notFound();
  const people = await listRecipients(id);
  const sentCount = Number(count) || 0;

  const notices: Record<string, { text: string; bad?: boolean }> = {
    sent: { text: `Sent to ${sentCount} ${sentCount === 1 ? 'person' : 'people'}.` },
    partly: { text: `Only ${sentCount} went out before the email service stopped. Those people are marked as emailed, so try the rest again.`, bad: true },
    failed: { text: 'Nothing was sent. Check the email settings, then try again.', bad: true },
    none: { text: 'Choose at least one person who hasn’t unsubscribed.', bad: true },
  };
  const notice = message ? notices[message] : undefined;

  return (
    <section>
      <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere]">
        <p>
          <Link className="back-link" href="/admin/coupons/">Back to coupons</Link>
        </p>
        <h1 className="admin-title">Email {coupon.code}</h1>
        <p className="lede">
          {describeDiscount(coupon)} for {coupon.forEveryone ? 'everyone' : 'the clients you chose'}.{' '}
          {coupon.forEveryone ? 'Choose who hears about it.' : 'They’re ticked already. Untick anyone you’d rather not email.'}
        </p>
        {!isRunning(coupon) && (
          <p className="glass glass-dim glass-pad font-medium text-alert">This coupon isn’t running today, so people can’t use it yet. Turn it on first.</p>
        )}
        {!coupon.forEveryone && (
          <p className="text-soft">Only the clients you chose can use this code.</p>
        )}
        {notice && (
          <Dismissible key={Date.now()} bad={notice.bad} className="glass glass-dim py-2 pr-3 pl-4 lg:pl-5">
            <p className={`py-2 font-medium ${notice.bad ? 'text-alert' : ''}`}>{notice.text}</p>
          </Dismissible>
        )}
        <form className="glass glass-dim glass-pad" action={sendCoupon.bind(null, coupon.id)}>
          {people.length === 0 ? (
            <p>No clients yet.</p>
          ) : (
            <RecipientPicker people={people} preselected={coupon.forEveryone ? [] : coupon.clients} />
          )}
        </form>
        <p className="text-sm text-soft">
          Every email has an unsubscribe link, as Canadian anti-spam law requires. Only email people who’ve booked with you or asked for offers.
        </p>
      </div>
    </section>
  );
}
