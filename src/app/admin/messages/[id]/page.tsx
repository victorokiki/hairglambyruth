import { site } from '@/data/site';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Dismissible from '@/components/Dismissible';
import { markUnread, removeMessage, reply } from '@/app/admin/messages/actions';
import ReplyForm from '@/components/admin/ReplyForm';
import { privateMeta } from '@/components/auth/AuthPage';
import { getMessage, setRead } from '@/lib/messages';

export const metadata = privateMeta('Message');

const ID = /^[0-9a-f-]{36}$/;
const when = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: site.timeZone }).format(date);

const notices: Record<string, { text: string; bad?: boolean }> = {
  sent: { text: 'Reply sent.' },
  'saved-no-email': { text: 'Reply saved in the client’s account, but the email failed. They can read it when they log in.', bad: true },
  empty: { text: 'Write a reply first.', bad: true },
  failed: { text: 'The reply wasn’t sent. Check the email settings, or reply from your own email.', bad: true },
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> };

export default async function MessagePage({ params, searchParams }: Props) {
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  if (!ID.test(id)) notFound();
  const item = await getMessage(id);
  if (!item || item.deletedAt) notFound();
  // Opening it counts as reading it. "Mark as unread" puts it back.
  if (!item.readAt) await setRead(id, true);
  const notice = message ? notices[message] : undefined;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <p>
        <Link className="back-link" href="/admin/messages/">Messages</Link>
      </p>
      <div>
        <h1 className="admin-title">{item.name}</h1>
        <p className="flex flex-wrap gap-x-4">
          <a href={`mailto:${item.email}`}>{item.email}</a>
          {item.phone && <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}>{item.phone}</a>}
          <Link href={`/admin/clients/${encodeURIComponent(item.email.toLowerCase())}/`}>Client page</Link>
        </p>
      </div>

      {notice && (
        <Dismissible key={Date.now()} bad={notice.bad} className="glass glass-dim py-2 pr-3 pl-4 lg:pl-5">
          <p className={`py-2 font-medium ${notice.bad ? 'text-alert' : ''}`}>{notice.text}</p>
        </Dismissible>
      )}

      <section className="glass glass-dim glass-pad" aria-label="Their message">
        <p className="text-sm text-soft">{when(item.createdAt)}</p>
        <p className="mt-2 whitespace-pre-wrap">{item.body}</p>
      </section>

      {item.replies.map((sent) => (
        <section key={sent.id} className="glass glass-dim glass-pad ml-[clamp(0.75rem,6vw,3rem)]" aria-label="Your reply">
          <p className="text-sm text-soft">You replied, {when(sent.sentAt)}</p>
          <p className="mt-2 whitespace-pre-wrap">{sent.body}</p>
        </section>
      ))}

      <section className="glass glass-dim glass-pad" aria-labelledby="reply-title">
        <h2 id="reply-title" className="mb-3 admin-h2">
          {item.replies.length ? 'Reply again' : 'Reply'}
        </h2>
        <ReplyForm action={reply.bind(null, id)} name={item.name} />
      </section>

      <div className="flex flex-wrap gap-3">
        <form action={markUnread.bind(null, id)}>
          <button className="btn btn-outline" type="submit">
            Mark as unread
          </button>
        </form>
        <form action={removeMessage.bind(null, id)}>
          <button className="text-action text-action-danger" type="submit">
            Delete
          </button>
        </form>
      </div>
    </div>
  );
}
