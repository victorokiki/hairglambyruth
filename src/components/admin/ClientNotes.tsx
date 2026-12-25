'use client';

import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';
import { addNote, deleteNote, type NoteState, undoNoteAction } from '@/app/admin/actions';
import { field, fieldLabel, formError } from '@/lib/forms';
import { limits } from '@/lib/profile';
import Dismissible from '@/components/Dismissible';

const initial: NoteState = {};

export function AddNote({ clientEmail }: { clientEmail: string }) {
  const [state, action, pending] = useActionState(addNote.bind(null, clientEmail), initial);
  const form = useRef<HTMLFormElement>(null);
  const [showSaved, setShowSaved] = useState(false);
  const search = useSearchParams().toString();

  useEffect(() => {
    if (!state.added) return;
    form.current?.reset();
    setShowSaved(true);
  }, [state.added]);

  // Any other change on the page, such as deleting a note or an undo, replaces the "Note saved" message.
  useEffect(() => setShowSaved(false), [search]);

  return (
    <form ref={form} className="grid justify-items-start gap-4" action={action}>
      <label className={fieldLabel}>
        Add a note
        <textarea className={field} name="body" rows={4} maxLength={limits.clientNote} placeholder="Likes medium knotless, tender at the edges" required />
      </label>
      {showSaved && state.undo && (
        <Dismissible key={state.undo} onGone={() => setShowSaved(false)}>
        <p className="flex flex-wrap items-center gap-x-3">
          Note saved.
          <button className="text-action" type="submit" formAction={undoNoteAction.bind(null, clientEmail, state.undo)} formNoValidate>
            Undo
          </button>
        </p>
        </Dismissible>
      )}
      {state.error && (
        <p role="alert" className={formError}>
          {state.error}
        </p>
      )}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save note'}
      </button>
    </form>
  );
}

export function DeleteNote({ clientEmail, noteId }: { clientEmail: string; noteId: string }) {
  return (
    <form action={deleteNote.bind(null, clientEmail, noteId)}>
      <button className="text-action text-action-danger" type="submit">
        Delete
      </button>
    </form>
  );
}
