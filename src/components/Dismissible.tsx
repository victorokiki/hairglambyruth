'use client';

import { X } from 'lucide-react';
import { Icon } from '@/components/icons';

import { type ReactNode, useEffect, useRef, useState } from 'react';

// The words that put a message on the page. Cleared from the address when it goes,
// so refreshing doesn't bring the message back.
const MESSAGE_PARAMS = ['message', 'undo', 'result', 'sent', 'error', 'notice', 'note', 'client', 'waitlist'];

// A message after an action. It has a close button, and success messages fade away on their
// own: after 6 seconds, or 10 when there's an Undo to reach. Touching or hovering it, or
// tabbing into it, pauses the timer. Errors stay until closed.
export default function Dismissible({
  children,
  bad = false,
  seconds,
  className = '',
  onGone,
}: {
  children: ReactNode;
  bad?: boolean;
  seconds?: number;
  className?: string;
  onGone?: () => void;
}) {
  const [state, setState] = useState<'shown' | 'leaving' | 'gone'>('shown');
  const [paused, setPaused] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const hasUndo = useRef(false);

  const close = () => setState((now) => (now === 'shown' ? 'leaving' : now));

  // A message with a button or link in it, such as Undo, stays longer.
  useEffect(() => {
    hasUndo.current = Boolean(content.current?.querySelector('button, a'));
  }, []);

  useEffect(() => {
    if (bad || paused || state !== 'shown') return;
    const wait = (seconds ?? (hasUndo.current ? 10 : 6)) * 1000;
    const timer = window.setTimeout(close, wait);
    return () => window.clearTimeout(timer);
  }, [bad, paused, state, seconds]);

  useEffect(() => {
    if (state !== 'leaving') return;
    // Matches the fade in the stylesheet, so the box is gone once it's invisible.
    const timer = window.setTimeout(() => {
      setState('gone');
      const url = new URL(window.location.href);
      if (MESSAGE_PARAMS.some((name) => url.searchParams.has(name))) {
        MESSAGE_PARAMS.forEach((name) => url.searchParams.delete(name));
        window.history.replaceState(window.history.state, '', url);
      }
      onGone?.();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [state, onGone]);

  if (state === 'gone') return null;

  return (
    <div
      role={bad ? 'alert' : 'status'}
      className={`dismissible flex items-start gap-2 ${className}`}
      data-leaving={state === 'leaving' || undefined}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div ref={content} className="min-w-0 flex-1">
        {children}
      </div>
      <button
        type="button"
        className="-mr-2 grid size-11 flex-none cursor-pointer place-items-center rounded-full text-soft hover:text-ink"
        aria-label="Close message"
        onClick={close}
      >
        <Icon icon={X} size="button" />
      </button>
    </div>
  );
}
