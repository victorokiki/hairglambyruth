'use client';

import { Check, Pencil } from 'lucide-react';
import { Icon } from '@/components/icons';

import Switch from '@/components/Switch';
import { useState } from 'react';
import { blockTime, saveHours } from '@/app/admin/schedule/actions';
import { field, fieldLabel } from '@/lib/forms';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Monday first, as the week reads on a calendar.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
// The start times offered as buttons: every hour from 7 AM to 8 PM.
const HOURLY = Array.from({ length: 14 }, (_, index) => `${String(index + 7).padStart(2, '0')}:00`);

const PENCIL = <Icon icon={Pencil} size="button" />;
const TICK = <Icon icon={Check} size="button" />;

export const clock = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

export type Week = { weekday: number; isOpen: boolean; startTimes: string[] }[];

// The weekly hours: an Open or Closed switch per day, and tap-to-pick start times for open days.
export function WeekForm({ week }: { week: Week }) {
  const [days, setDays] = useState(() =>
    Object.fromEntries(WEEK_ORDER.map((weekday) => {
      const day = week.find((item) => item.weekday === weekday);
      return [weekday, { open: Boolean(day?.isOpen), times: day?.startTimes ?? [] }];
    })) as Record<number, { open: boolean; times: string[] }>,
  );
  // Any odd times already saved, such as 9:30, stay on offer next to the hourly ones.
  const offered = [...new Set([...HOURLY, ...Object.values(days).flatMap((day) => day.times)])].sort();
  const update = (weekday: number, change: Partial<{ open: boolean; times: string[] }>) =>
    setDays((now) => ({ ...now, [weekday]: { ...now[weekday], ...change } }));
  // One day's time buttons at a time, so the week fits on a phone screen.
  const [editing, setEditing] = useState<number | null>(null);
  const emptyOpenDay = WEEK_ORDER.find((weekday) => days[weekday].open && days[weekday].times.length === 0);

  return (
    <form action={saveHours} className="glass glass-dim glass-pad grid gap-1">
      {WEEK_ORDER.map((weekday) => {
        const day = days[weekday];
        return (
          <fieldset key={weekday} className="grid gap-3 border-b border-ink/12 py-4 first:pt-0 last:border-0">
            <legend className="sr-only">{WEEKDAYS[weekday]}</legend>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">{WEEKDAYS[weekday]}</p>
                <p className={`text-[0.875rem] ${day.open && day.times.length === 0 ? 'text-alert' : 'text-soft'}`}>
                  {!day.open ? 'Closed' : day.times.length === 0 ? 'Pick at least one time' : day.times.map(clock).join(', ')}
                </p>
                {day.open && editing !== weekday && (
                  <button type="button" className="btn btn-outline btn-sm mt-2" aria-expanded={false} onClick={() => setEditing(weekday)}>
                    {PENCIL}
                    Change times
                  </button>
                )}
              </div>
              <Switch
                type="button"
                on={day.open}
                onLabel="Open"
                offLabel="Closed"
                ariaLabel={`${WEEKDAYS[weekday]} open`}
                labelClassName="text-[0.9375rem] text-soft"
                onClick={() => {
                  update(weekday, { open: !day.open });
                  // Opening a day goes straight to picking its times.
                  setEditing(day.open ? null : weekday);
                }}
              />
            </div>
            {day.open && <input type="hidden" name={`open-${weekday}`} value="on" />}
            {day.open && day.times.map((time) => <input key={time} type="hidden" name={`start-${weekday}`} value={time} />)}
            {day.open && editing === weekday && (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7" role="group" aria-label={`${WEEKDAYS[weekday]} start times`}>
                {offered.map((time) => {
                  const on = day.times.includes(time);
                  return (
                    <button
                      key={time}
                      type="button"
                      className="time-chip min-h-11 text-[0.875rem]"
                      aria-pressed={on}
                      onClick={() => update(weekday, { times: on ? day.times.filter((item) => item !== time) : [...day.times, time].sort() })}
                    >
                      {clock(time)}
                    </button>
                  );
                })}
              </div>
            )}
            {day.open && editing === weekday && (
              <button type="button" className="btn btn-sm justify-self-start" aria-expanded onClick={() => setEditing(null)}>
                {TICK}
                Done
              </button>
            )}
          </fieldset>
        );
      })}
      {emptyOpenDay !== undefined && (
        <p role="alert" className="font-medium text-alert">
          {WEEKDAYS[emptyOpenDay]} is open with no times. Pick a time, or set it to Closed.
        </p>
      )}
      <p className="text-[0.875rem] text-soft">Each start time takes one client.</p>
      <button className="btn mt-2 justify-self-start" type="submit" disabled={emptyOpenDay !== undefined}>
        Save my week
      </button>
    </form>
  );
}

// Time off in three plain choices, each asking only what it needs.
export function TimeOffForm({ today }: { today: string }) {
  const [kind, setKind] = useState<'day' | 'days' | 'hours'>('day');
  const choices = [
    { id: 'day', label: 'A day' },
    { id: 'days', label: 'A few days' },
    { id: 'hours', label: 'Part of a day' },
  ] as const;
  return (
    <form action={blockTime} className="glass glass-dim glass-pad grid gap-4">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="How much time off">
        {choices.map((choice) => (
          <button key={choice.id} type="button" className="time-chip min-h-11 px-1 text-[0.875rem] whitespace-nowrap" aria-pressed={kind === choice.id} onClick={() => setKind(choice.id)}>
            {choice.label}
          </button>
        ))}
      </div>
      {kind !== 'hours' && <input type="hidden" name="allDay" value="on" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldLabel}>
          {kind === 'days' ? 'First day off' : 'Day'}
          <input className={field} type="date" name="date" min={today} required />
        </label>
        {kind === 'days' && (
          <label className={fieldLabel}>
            Last day off
            <input className={field} type="date" name="endDate" min={today} required />
          </label>
        )}
        {kind === 'hours' && (
          <div className="grid grid-cols-2 gap-3">
            <label className={fieldLabel}>
              From
              <select className={field} name="from" defaultValue="09:00">
                {HOURLY.map((time) => (
                  <option key={time} value={time}>
                    {clock(time)}
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              Until
              <select className={field} name="to" defaultValue="13:00">
                {[...HOURLY.slice(1), '21:00'].map((time) => (
                  <option key={time} value={time}>
                    {clock(time)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>
      <label className={fieldLabel}>
        Note for yourself (optional)
        <input className={field} name="note" maxLength={255} placeholder="Holiday, dentist" />
      </label>
      <p className="text-[0.875rem] text-soft">Booked appointments stay as they are.</p>
      <button className="btn justify-self-start" type="submit">
        Take time off
      </button>
    </form>
  );
}
