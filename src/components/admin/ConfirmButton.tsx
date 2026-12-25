'use client';

import { useState } from 'react';
import ConfirmSheet from '@/components/admin/ConfirmSheet';

// A form with one button that asks before doing something that can't be undone. The question opens
// in the admin's confirm sheet; its red button submits the form.
export default function ConfirmButton({
  action,
  question,
  children,
  className = 'text-action text-action-danger',
}: {
  action: () => Promise<void>;
  question: string;
  children: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <form action={action}>
      <button className={className} type="button" onClick={() => setAsking(true)}>
        {children}
      </button>
      <ConfirmSheet open={asking} onClose={() => setAsking(false)} title={question} confirmLabel={children} tone="danger" />
    </form>
  );
}
