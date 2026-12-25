'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Icon } from '@/components/icons';

import { type ReactNode, useState } from 'react';
import { addDays, formatDay, formatTime, nowAtSalon, weekdayOf } from '@/lib/schedule-time';

export type OpenDay = { date: string; slots: string[] };

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const monthTitle = (month: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));

const shiftMonth = (month: string, by: number) => {
  const d = new Date(`${month}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
};

const daysIn = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();


// A month calendar of the days that still have open times, then that day's times. With `full` and
// `onFull`, a working day that's fully booked can be picked too, and shows what onFull draws instead.
export default function TimePicker({
  days,
  value,
  onChange,
  full = [],
  onFull,
}: {
  days: OpenDay[];
  value: string | null;
  onChange: (start: string | null) => void;
  full?: string[];
  onFull?: (date: string) => ReactNode;
}) {
  const [date, setDate] = useState<string | null>(value ? value.slice(0, 10) : null);
  const fullDays = new Set(onFull ? full : []);
  const shown = days.some((day) => day.date === date) || fullDays.has(date ?? '') ? date : (days[0]?.date ?? null);
  const slots = days.find((day) => day.date === shown)?.slots ?? [];
  const open = new Set(days.map((day) => day.date));
  const every = [...open, ...fullDays].sort();
  const firstMonth = every[0]?.slice(0, 7) ?? nowAtSalon().slice(0, 7);
  const lastMonth = every.at(-1)?.slice(0, 7) ?? firstMonth;
  const [month, setMonth] = useState((shown ?? firstMonth).slice(0, 7));
  const today = nowAtSalon().slice(0, 10);

  const first = `${month}-01`;
  const cells: (string | null)[] = [
    ...Array.from({ length: weekdayOf(first) }, () => null),
    ...Array.from({ length: daysIn(month) }, (_, index) => addDays(first, index)),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <>
      <div className="mt-4 mb-3 flex items-center justify-between gap-3">
        <p className="font-medium" aria-live="polite">
          {monthTitle(month)}
        </p>
        <div className="flex gap-2">
          <button type="button" className="cal-arrow" aria-label="Previous month" disabled={month <= firstMonth} onClick={() => setMonth(shiftMonth(month, -1))}>
            <Icon icon={ChevronLeft} />
          </button>
          <button type="button" className="cal-arrow" aria-label="Next month" disabled={month >= lastMonth} onClick={() => setMonth(shiftMonth(month, 1))}>
            <Icon icon={ChevronRight} />
          </button>
        </div>
      </div>
      <div className="cal-grid cal-pick" role="group" aria-label="Date">
        {WEEKDAYS.map((name) => (
          <abbr key={name} className="cal-head" title={name}>
            {name[0]}
          </abbr>
        ))}
        {cells.map((day, index) => {
          if (!day) return <span key={`pad-${index}`} className="cal-pad" aria-hidden="true" />;
          const available = open.has(day);
          const isFull = fullDays.has(day);
          return (
            <button
              key={day}
              type="button"
              className={`cal-day${day === today ? ' is-today' : ''}${isFull ? ' is-full' : ''}`}
              disabled={!available && !isFull}
              aria-pressed={day === shown}
              aria-label={`${formatDay(`${day}T00:00`)}${available ? '' : isFull ? ', full, join the waitlist' : ', no times left'}`}
              onClick={() => {
                setDate(day);
                onChange(null);
              }}
            >
              <span>{Number(day.slice(8))}</span>
            </button>
          );
        })}
      </div>
      {fullDays.size > 0 && (
        <p className="mt-3 flex items-center gap-2 text-[0.8125rem] text-soft">
          <span className="cal-full-key" aria-hidden="true" />
          Full: tap to join the waitlist
        </p>
      )}
      {shown && <p className="mt-4 font-medium">{formatDay(`${shown}T00:00`)}</p>}
      {shown && fullDays.has(shown) && onFull?.(shown)}
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Time">
        {slots.map((slot) => (
          <button key={slot} type="button" className="time-chip" aria-pressed={slot === value} onClick={() => onChange(slot)}>
            {formatTime(slot)}
          </button>
        ))}
      </div>
    </>
  );
}
