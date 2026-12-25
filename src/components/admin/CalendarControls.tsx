'use client';

import { CalendarDays } from 'lucide-react';
import { Icon } from '@/components/icons';

import { useRouter } from 'next/navigation';

export const STATUSES = [
  ['all', 'All bookings'],
  ['confirmed', 'Confirmed'],
  ['pending', 'Needs action'],
  ['completed', 'Completed'],
  ['no-show', 'No-show'],
  ['cancelled', 'Cancelled'],
] as const;

// "Nov 7, 2026", worked out from the date itself so it reads the same on the server and the phone.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shownDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return year && month && day ? `${MONTHS[month - 1]} ${day}, ${year}` : 'Choose a date';
};

// Jumping to a date and filtering by status, each the moment it changes. The rest of the calendar is links.
export default function CalendarControls({ base, date, status }: { base: Record<string, string>; date: string; status: string }) {
  const router = useRouter();
  const go = (change: Record<string, string>) => {
    const params = new URLSearchParams({ ...base, ...change });
    for (const [key, value] of [...params]) if (!value || (key === 'status' && value === 'all')) params.delete(key);
    router.push(`/admin/schedule/?${params}`, { scroll: false });
  };
  return (
    <>
      {/* iPhone draws a date box's own text at the top of the box, so the box shows the date as
          ordinary text, centred like every other control, and the real date picker lies invisibly
          over the whole box: a tap or click anywhere opens it. */}
      <label className="cal-control cal-date">
        <span className="sr-only">Go to date</span>
        <Icon icon={CalendarDays} size="field" />
        <span aria-hidden="true">{shownDate(date)}</span>
        <input type="date" value={date} onChange={(event) => event.target.value && go({ date: event.target.value, sel: '' })} />
      </label>
      <label className="cal-control">
        <span className="sr-only">Booking status</span>
        <select value={status} onChange={(event) => go({ status: event.target.value, sel: '' })}>
          {STATUSES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
