import { undoScheduleAction } from '@/app/admin/schedule/actions';
import { scheduleMessages } from '@/app/admin/schedule/messages';
import Notice from '@/components/Notice';
import { canUndo } from '@/lib/undo';

// The message after an action on an Appointments page, with Undo when it can still be undone.
export default async function ScheduleNotice({ message, undo, back }: { message?: unknown; undo?: unknown; back: string }) {
  const notice = typeof message === 'string' ? scheduleMessages[message] : undefined;
  if (!notice) return null;
  const undoable = typeof undo === 'string' && (await canUndo(undo, 'admin')) ? undo : null;
  return (
    <Notice
      text={notice.text}
      bad={notice.bad}
      undo={undoable ? undoScheduleAction.bind(null, undoable, back) : undefined}
      undoLabel={notice.emails ? 'Undo and email the client' : 'Undo'}
    />
  );
}
