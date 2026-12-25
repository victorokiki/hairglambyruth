import { requireAdmin } from '@/lib/session';
import Link from 'next/link';
import { unblockTime } from '@/app/admin/schedule/actions';
import { TimeOffForm, WeekForm } from '@/components/admin/HoursForms';
import ScheduleNotice from '@/components/admin/ScheduleNotice';
import { privateMeta } from '@/components/auth/AuthPage';
import { getBlockedTimes, getWorkingHours } from '@/lib/schedule';
import { formatTime, nowAtSalon } from '@/lib/schedule-time';

export const metadata = privateMeta('Hours and time off');

const shortDay = (local: string) =>
  new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${local.slice(0, 10)}T12:00:00Z`));

// "Wed, Dec 24, all day", "Wed, Dec 24 to Fri, Dec 26, all day" or "Fri, Dec 5, 1:00 PM to 4:00 PM".
function describe(block: { start: string; end: string }) {
  const sameDay = block.start.slice(0, 10) === block.end.slice(0, 10);
  const allDay = block.start.endsWith('00:00') && block.end.endsWith('23:59');
  if (allDay) return sameDay ? `${shortDay(block.start)}, all day` : `${shortDay(block.start)} to ${shortDay(block.end)}, all day`;
  if (sameDay) return `${shortDay(block.start)}, ${formatTime(block.start)} to ${formatTime(block.end)}`;
  return `${shortDay(block.start)}, ${formatTime(block.start)} to ${shortDay(block.end)}, ${formatTime(block.end)}`;
}

export default async function Availability({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  // Ruth only. Her team gets "not found".
  await requireAdmin();
  const { message, undo } = await searchParams;
  const [hours, blocked] = await Promise.all([getWorkingHours(), getBlockedTimes()]);
  const week = [...hours.entries()].map(([weekday, day]) => ({ weekday, isOpen: day.isOpen, startTimes: day.startTimes }));

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-6 [overflow-wrap:anywhere]">
      <p>
        <Link className="back-link" href="/admin/schedule/">Appointments</Link>
      </p>
      <h1 className="admin-title">Hours and time off</h1>
      <ScheduleNotice message={message} undo={undo} back="/admin/schedule/availability/" />

      <section className="grid gap-3" aria-labelledby="week-title">
        <h2 id="week-title" className="admin-h2">
          Your week
        </h2>
        {/* Keyed by the saved hours, so it redraws after a save or an undo. */}
        <WeekForm key={JSON.stringify(week)} week={week} />
      </section>

      <section className="grid gap-3" aria-labelledby="off-title">
        <h2 id="off-title" className="admin-h2">
          Take time off
        </h2>
        <TimeOffForm today={nowAtSalon().slice(0, 10)} />
        {blocked.length > 0 && (
          <div className="glass glass-dim glass-pad">
            <h3 className="font-medium">Your time off</h3>
            <ul className="mt-1 divide-y divide-ink/12">
              {blocked.map((block) => (
                <li key={block.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                  <div>
                    <p>{describe(block)}</p>
                    {block.note && <p className="text-[0.875rem] text-soft">{block.note}</p>}
                  </div>
                  <form action={unblockTime.bind(null, block.id)}>
                    <button className="text-action" type="submit">
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
