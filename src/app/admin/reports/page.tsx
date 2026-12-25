import { requireAdmin, requireFeature } from '@/lib/session';
import Link from 'next/link';
import { privateMeta } from '@/components/auth/AuthPage';
import { formatAmount } from '@/data/services';
import { bucketMoney, getReport, rangeFor } from '@/lib/reports';

export const metadata = privateMeta('Reports');

const RANGES = [
  { key: 'month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: 'year', label: 'This year' },
];

const percent = (value: number) => `${Math.round(value * 100)}%`;

// "Up $120 on the period before", in words rather than colour, so it reads the same for everyone.
function Change({ now, before, versus, money, points }: { now: number; before: number; versus: string; money?: boolean; points?: boolean }) {
  const diff = now - before;
  if (Math.abs(diff) < (points ? 0.005 : 1)) return <span>Same as {versus}</span>;
  const amount = money ? formatAmount(Math.abs(diff)) : points ? `${Math.round(Math.abs(diff) * 100)} points` : Math.abs(diff);
  return (
    <span>
      {diff > 0 ? '+' : '−'}
      {amount} vs {versus}
    </span>
  );
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  // Ruth only. Her team gets "not found".
  await requireAdmin();
  await requireFeature('reports');
  const { range: asked } = await searchParams;
  const range = rangeFor(asked);
  const [report, before] = await Promise.all([getReport(range.from, range.to), getReport(range.previous.from, range.previous.to)]);
  const buckets = bucketMoney(report.money, range);
  const versus = range.key === 'year' ? 'last year' : range.key === 'last-month' ? 'the month before' : 'last month';
  const top = Math.max(...buckets.map((bucket) => bucket.cents), 1);
  const topStyle = Math.max(...report.styles.map(([, count]) => count), 1);

  return (
    <div className="grid max-w-[64rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Reports</h1>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Date range">
        {RANGES.map((item) => (
          <Link
            key={item.key}
            className={`btn ${item.key === range.key ? '' : 'btn-outline'}`}
            href={item.key === 'month' ? '/admin/reports/' : `/admin/reports/?range=${item.key}`}
            aria-current={item.key === range.key ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <p className="stat glass glass-dim">
          <span>Collected</span>
          <b>{formatAmount(report.collected)}</b>
          <Change now={report.collected} before={before.collected} versus={versus} money />
        </p>
        <p className="stat glass glass-dim">
          <span>Appointments done</span>
          <b>{report.completed}</b>
          <Change now={report.completed} before={before.completed} versus={versus} />
        </p>
        <p className="stat glass glass-dim">
          <span>Returning clients</span>
          <b>{percent(report.returningRate)}</b>
          <Change now={report.returningRate} before={before.returningRate} versus={versus} points />
        </p>
        <p className="stat glass glass-dim">
          <span>No-shows</span>
          <b>{percent(report.noShowRate)}</b>
          <span>
            {report.noShows} of {report.completed + report.noShows}
          </span>
        </p>
      </div>

      <section className="glass glass-dim glass-pad" aria-labelledby="money-title">
        <h2 id="money-title" className="admin-h2">
          Money in, by {range.bucket}
        </h2>
        {/* One series, so no legend: the title names it. The bars are a picture of the table below it. */}
        <div className="mt-5 flex h-48 items-end gap-[2px]" role="img" aria-label={`Money in by ${range.bucket}. The table below has the amounts.`}>
          {buckets.map((bucket) => (
            <div key={bucket.from} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${bucket.label}: ${formatAmount(bucket.cents)}`}>
              <span className="pointer-events-none absolute bottom-[calc(100%+0.25rem)] left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-2 py-1 text-[0.8125rem] text-[var(--btn-ink)] group-hover:block">
                {bucket.label}: {formatAmount(bucket.cents)}
              </span>
              <span
                className="mx-auto block w-full max-w-14 rounded-t-[4px] bg-[var(--series)]"
                style={{ height: bucket.cents ? `${Math.max((bucket.cents / top) * 100, 2)}%` : '0' }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-[2px] border-t border-ink/30 pt-1 text-[0.75rem] text-soft">
          {buckets.map((bucket, index) => (
            <span key={bucket.from} className="min-w-0 flex-1 truncate text-center">
              {buckets.length > 8 && index % 2 ? '' : bucket.label}
            </span>
          ))}
        </div>
        <details className="mt-4">
          <summary className="text-action">Show as a table</summary>
          <table className="mt-2 w-full text-left">
            <thead>
              <tr className="text-soft">
                <th className="py-1 font-medium">{range.bucket === 'week' ? 'Week of' : 'Month'}</th>
                <th className="py-1 text-right font-medium">Money in</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((bucket) => (
                <tr key={bucket.from} className="border-t border-ink/18">
                  <td className="py-1.5">{bucket.label}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatAmount(bucket.cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[3fr_2fr]">
        <section className="glass glass-dim glass-pad" aria-labelledby="styles-title">
          <h2 id="styles-title" className="admin-h2">
            Most booked styles
          </h2>
          {report.styles.length === 0 ? (
            <p className="mt-2 text-soft">No bookings in this period.</p>
          ) : (
            <ul className="mt-3 grid gap-3">
              {report.styles.slice(0, 8).map(([name, count]) => (
                <li key={name} className="grid gap-1">
                  <span className="flex justify-between gap-4">
                    <span className="min-w-0">{name}</span>
                    <span className="font-medium tabular-nums">{count}</span>
                  </span>
                  <span className="block h-2 rounded-full bg-ink/10">
                    <span className="block h-full rounded-full bg-[var(--series)]" style={{ width: `${(count / topStyle) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
          {report.styles.length > 8 && <p className="mt-3 text-sm text-soft">And {report.styles.length - 8} more.</p>}
        </section>

        <section className="glass glass-dim glass-pad" aria-labelledby="clients-title">
          <h2 id="clients-title" className="admin-h2">
            Clients
          </h2>
          <dl className="mt-3 grid gap-2">
            {[
              ['Clients booked', report.clients],
              ['New', report.newClients],
              ['Returning', report.returning],
              ['Appointments booked', report.booked],
              ['Cancelled', report.cancelled],
              ['No-shows', report.noShows],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-ink/18 pb-2 last:border-0">
                <dt>{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-soft">Counts no-shows you’ve marked.</p>
        </section>
      </div>
    </div>
  );
}
