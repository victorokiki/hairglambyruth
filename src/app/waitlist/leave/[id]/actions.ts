'use server';

import { redirect } from 'next/navigation';
import { scheduleChanged } from '@/lib/schedule';
import { removeEntry, restoreEntry } from '@/lib/waitlist';

const page = (id: string, result: string) => `/waitlist/leave/${encodeURIComponent(id)}/?result=${result}`;

export async function leaveWaitlist(id: string) {
  const left = await removeEntry(id);
  // A time held for them goes to the next person.
  if (left?.status === 'offered') await scheduleChanged();
  redirect(page(id, 'left'));
}

export async function rejoinWaitlist(id: string) {
  const back = await restoreEntry(id);
  if (back) await scheduleChanged();
  redirect(page(id, back ? 'rejoined' : 'expired'));
}
