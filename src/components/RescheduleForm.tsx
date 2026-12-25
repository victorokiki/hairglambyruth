'use client';

import { useActionState, useState } from 'react';
import { askToReschedule, type RescheduleState } from '@/app/booking/[id]/actions';
import TimePicker, { type OpenDay } from '@/components/TimePicker';
import { formatWhen } from '@/lib/schedule-time';

const initial: RescheduleState = {};

export default function RescheduleForm({ id, bookingKey, days }: { id: string; bookingKey: string; days: OpenDay[] }) {
  const [start, setStart] = useState<string | null>(null);
  const [state, action, pending] = useActionState(askToReschedule.bind(null, id, bookingKey), initial);

  return (
    <form action={action}>
      <input type="hidden" name="start" value={start ?? ''} />
      <TimePicker days={days} value={start} onChange={setStart} />
      {state.error && (
        <p role="alert" className="mt-4 font-medium text-alert">
          {state.error}
        </p>
      )}
      <p className="mt-5" aria-live="polite">
        {start ? (
          <>
            Ask for: <b>{formatWhen(start)}</b>
          </>
        ) : (
          <span className="text-soft">Choose a day, then a time.</span>
        )}
      </p>
      <button className="btn mt-4" type="submit" disabled={!start || pending}>
        {pending ? 'Sending…' : 'Ask to move'}
      </button>
    </form>
  );
}
