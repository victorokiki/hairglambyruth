import Dismissible from '@/components/Dismissible';

// The message after an action, with an Undo button when it can still be undone.
// It has a close button and fades away on its own, unless it's an error.
export default function Notice({
  text,
  bad,
  undo,
  undoLabel = 'Undo',
  className = '',
}: {
  text: string;
  bad?: boolean;
  undo?: () => Promise<void>;
  undoLabel?: string;
  className?: string;
}) {
  return (
    // A new key each time the page is drawn, so the next action's message shows even if this one was closed.
    <Dismissible key={Date.now()} bad={bad} className={`notice-pin glass glass-dim py-2 pr-3 pl-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1">
        <p className={`py-1 font-medium ${bad ? 'text-alert' : ''}`}>{text}</p>
        {undo && (
          <form action={undo}>
            <button className="btn btn-outline min-h-11 !py-2" type="submit">
              {undoLabel}
            </button>
          </form>
        )}
      </div>
    </Dismissible>
  );
}
