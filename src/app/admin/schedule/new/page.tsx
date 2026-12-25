import Link from 'next/link';
import NewBookingForm from '@/components/admin/NewBookingForm';
import ScheduleNotice from '@/components/admin/ScheduleNotice';
import { privateMeta } from '@/components/auth/AuthPage';
import { addOns, bookableList } from '@/data/services';
import { loadPrices } from '@/lib/prices';

export const metadata = privateMeta('New booking');

type Props = { searchParams: Promise<{ name?: string; email?: string; phone?: string; message?: string }> };

// For clients who book by message, phone or in person, so the calendar always has everyone.
export default async function NewBooking({ searchParams }: Props) {
  const [{ name, email, phone, message }] = await Promise.all([searchParams, loadPrices(true)]);
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5">
      <p>
        <Link className="back-link" href="/admin/schedule/">Appointments</Link>
      </p>
      <div>
        <h1 className="admin-title">New booking</h1>
        <p className="text-soft">Nothing is charged here.</p>
      </div>
      <ScheduleNotice message={message} back="/admin/schedule/new/" />
      <NewBookingForm
        styles={bookableList()}
        extras={addOns.map((item) => ({ name: item.name, price: item.price }))}
        prefill={{ name: text(name, 170), email: text(email, 255), phone: text(phone, 30) }}
      />
    </div>
  );
}
