import Link from 'next/link';
import Switch from '@/components/Switch';
import { removeCoupon, toggleBanner, toggleCoupon, undoCouponAction } from '@/app/admin/coupons/actions';
import CouponForm from '@/components/admin/CouponForm';
import Notice from '@/components/Notice';
import { privateMeta } from '@/components/auth/AuthPage';
import { formatAmount } from '@/data/services';
import { describeDiscount } from '@/lib/coupon-math';
import { isRunning, listCouponClients, listCoupons } from '@/lib/coupons';
import { requireAdmin, requireFeature } from '@/lib/session';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Coupons');

const messages: Record<string, { text: string; bad?: boolean }> = {
  created: { text: 'Coupon created. Clients can use it now, within its dates.' },
  exists: { text: 'There’s already a coupon with that code. Choose another code.', bad: true },
  'bad-code': { text: 'The code needs 3 to 20 letters, numbers or dashes.', bad: true },
  'bad-value': { text: 'Enter how much it takes off: a whole percent from 1 to 100, or a dollar amount.', bad: true },
  'bad-dates': { text: 'Check the dates: the end can’t be before the start.', bad: true },
  'bad-max': { text: 'Total uses must be a whole number, or empty for no limit.', bad: true },
  'bad-email': { text: 'One of the other emails doesn’t look right. Check it and try again.', bad: true },
  'no-clients': { text: 'Choose at least one client, or make it for everyone.', bad: true },
  'turned-on': { text: 'Coupon turned on.' },
  'turned-off': { text: 'Coupon turned off. Nobody can use it now.' },
  'banner-on': { text: 'The offer bar is showing on the website.' },
  'banner-off': { text: 'The offer bar is hidden.' },
  deleted: { text: 'Coupon deleted. Nobody can use it now.' },
  undone: { text: 'Undone. Everything is back as it was.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

function when(startsOn: string | null, endsOn: string | null) {
  if (startsOn && endsOn) return `${shortDate(startsOn)} to ${shortDate(endsOn)}`;
  if (startsOn) return `From ${shortDate(startsOn)}`;
  if (endsOn) return `Until ${shortDate(endsOn)}`;
  return 'No end date';
}

const panel = 'glass glass-dim glass-pad';

export default async function Coupons({ searchParams }: { searchParams: Promise<{ message?: string | string[]; undo?: string | string[]; coupon?: string | string[]; for?: string | string[] }> }) {
  await requireAdmin();
  await requireFeature('coupons');
  const { message, undo, coupon: newCoupon, for: forWhom } = await searchParams;
  const notice = typeof message === 'string' ? messages[message] : undefined;
  const undoable = typeof undo === 'string' && (await canUndo(undo, 'admin')) ? undo : null;
  const [coupons, clients] = await Promise.all([listCoupons(), listCouponClients()]);

  return (
    <section>
      <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-4 [overflow-wrap:anywhere]">
        <h1 className="admin-title">Coupons</h1>
        {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoCouponAction.bind(null, undoable) : undefined} />}
        {message === 'created' && typeof newCoupon === 'string' && /^[0-9a-f-]{36}$/.test(newCoupon) && (
          <p>
            <Link className="btn" href={`/admin/coupons/${newCoupon}/send/`}>
              Email clients
            </Link>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <p className="stat glass glass-dim">
            <span>Running today</span>
            <b>{coupons.filter((coupon) => isRunning(coupon)).length}</b>
          </p>
          <p className="stat glass glass-dim">
            <span>Times used</span>
            <b>{coupons.reduce((sum, coupon) => sum + coupon.uses, 0)}</b>
          </p>
          <p className="stat glass glass-dim">
            <span>Saved clients</span>
            <b>{formatAmount(coupons.reduce((sum, coupon) => sum + coupon.savedCents, 0))}</b>
          </p>
          <p className="stat glass glass-dim">
            <span>On the website</span>
            <b className="truncate !text-[clamp(0.875rem,3.6vw,1.125rem)] [overflow-wrap:normal]">{coupons.find((coupon) => coupon.showBanner && isRunning(coupon) && coupon.forEveryone)?.code ?? 'None'}</b>
          </p>
        </div>

        <h2 className="mt-4 admin-h2">Your coupons</h2>
        {coupons.length === 0 ? (
          <p className={panel}>No coupons yet.</p>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
            {coupons.map((coupon) => {
              const running = isRunning(coupon);
              return (
                <li key={coupon.id} className={panel}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="admin-h2 font-medium tracking-[0.02em]">{coupon.code}</p>
                    <span className="status-pill" data-status={!coupon.active ? 'inactive' : running ? 'completed' : 'pending'}>
                      {!coupon.active ? 'Off' : running ? 'Running' : 'Not running today'}
                    </span>
                  </div>
                  <p className="mt-1">
                    {describeDiscount(coupon)} for {coupon.forEveryone ? 'everyone' : `${coupon.clients.length} chosen client${coupon.clients.length === 1 ? '' : 's'}`}.{' '}
                    {when(coupon.startsOn, coupon.endsOn)}.
                  </p>
                  <p className="text-soft">
                    Used {coupon.uses === 1 ? 'once' : `${coupon.uses} times`}
                    {coupon.maxUses !== null && ` of ${coupon.maxUses}`}
                    {coupon.savedCents > 0 && `, saving clients ${formatAmount(coupon.savedCents)}`}.{coupon.onePerClient ? ' Once per client.' : ''}
                    {coupon.showBanner && ' Shown in the offer bar.'}
                  </p>
                  {!coupon.forEveryone && (
                    <details className="mt-2">
                      <summary className="text-action">Who can use it</summary>
                      <ul className="mt-1 text-sm">
                        {coupon.clients.map((email) => (
                          <li key={email}>{email}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-ink/18 pt-3">
                    <form action={toggleCoupon.bind(null, coupon.id, !coupon.active)}>
                      <Switch on={coupon.active} label="On" />
                    </form>
                    {coupon.forEveryone && coupon.active && (
                      <form action={toggleBanner.bind(null, coupon.id, !coupon.showBanner)}>
                        <Switch on={coupon.showBanner} label="Offer bar" />
                      </form>
                    )}
                    <Link className="btn btn-outline" href={`/admin/coupons/${coupon.id}/send/`}>
                      Email clients
                    </Link>
                    <form className="ml-auto" action={removeCoupon.bind(null, coupon.id)}>
                      <button className="text-action text-action-danger" type="submit">
                        Delete
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <h2 id="new-coupon" className="mt-6 scroll-mt-6 admin-h2">
          Make a coupon
        </h2>
        <div className={panel}>
          <CouponForm clients={clients} forVip={forWhom === 'vip'} />
        </div>
      </div>
    </section>
  );
}
