import { site } from '@/data/site';
import Link from 'next/link';
import { undoMessageAction } from '@/app/admin/messages/actions';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import { listMessages } from '@/lib/messages';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Messages');

const messages: Record<string, { text: string; bad?: boolean }> = {
  deleted: { text: 'Message deleted.' },
  unread: { text: 'Marked as unread.' },
  undone: { text: 'Undone.' },
  missing: { text: 'That message no longer exists.', bad: true },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const filters = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'unanswered', label: 'Not answered' },
] as const;

const when = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: site.timeZone }).format(date);

type Props = { searchParams: Promise<{ show?: string; message?: string; undo?: string }> };

export default async function Messages({ searchParams }: Props) {
  const { show, message, undo } = await searchParams;
  const filter = filters.find((item) => item.key === show)?.key ?? 'all';
  const list = await listMessages(filter);
  const notice = message ? messages[message] : undefined;
  const undoable = undo && (await canUndo(undo, 'admin')) ? undo : null;
  const emailReady = Boolean(process.env.RESEND_API_KEY && process.env.DEPOSIT_EMAIL_FROM && process.env.DEPOSIT_EMAIL_TO);
  const remindersReady = Boolean(process.env.CRON_SECRET);

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Messages</h1>
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoMessageAction.bind(null, undoable) : undefined} />}

      <section className="glass glass-dim glass-pad grid gap-x-8 gap-y-1 sm:grid-cols-2" aria-label="Automatic emails">
        <p className="flex items-center justify-between gap-3">
          Booking confirmations
          <span className="status-pill" data-status={emailReady ? 'completed' : 'pending'}>
            {emailReady ? 'On' : 'Not set up'}
          </span>
        </p>
        <p className="flex items-center justify-between gap-3">
          Day-before reminders
          <span className="status-pill" data-status={emailReady && remindersReady ? 'completed' : 'pending'}>
            {emailReady && remindersReady ? 'On' : 'Not set up'}
          </span>
        </p>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="Show">
        {filters.map((item) => (
          <Link
            key={item.key}
            className={`btn ${item.key === filter ? '' : 'btn-outline'}`}
            href={item.key === 'all' ? '/admin/messages/' : `/admin/messages/?show=${item.key}`}
            aria-current={item.key === filter ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="glass glass-dim glass-pad">
          {filter === 'all' ? 'No messages yet.' : 'All caught up.'}
        </p>
      ) : (
        <ul className="glass glass-dim divide-y divide-ink/18 px-4 lg:px-5">
          {list.map((item) => (
            <li key={item.id}>
              <Link className="grid gap-1 py-4 text-ink no-underline" href={`/admin/messages/${item.id}/`}>
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className={item.readAt ? 'font-medium' : 'font-semibold'}>
                    {!item.readAt && <span className="sr-only">Unread: </span>}
                    {item.name}
                  </span>
                  <span className="text-[0.875rem] text-soft">{when(item.createdAt)}</span>
                </span>
                <span className="line-clamp-2 text-soft">{item.body}</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {!item.readAt && (
                    <span className="status-pill" data-status="confirmed">
                      New
                    </span>
                  )}
                  {item.replies > 0 ? (
                    <span className="status-pill" data-status="inactive">
                      Answered
                    </span>
                  ) : (
                    <span className="status-pill" data-status="pending">
                      Not answered
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
