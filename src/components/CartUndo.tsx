'use client';

import { useCallback, useState } from 'react';
import Dismissible from '@/components/Dismissible';
import { type Cart, restoreCart, snapshotCart } from '@/lib/cart';

// Undo for removing things from the cart. Call remove() with what was removed, the change to make, and
// where on the page it happened; messageAt(place) shows the Undo there, until the next removal.
export function useCartUndo() {
  const [last, setLast] = useState<{ text: string; cart: Cart; place: string; at: number } | null>(null);

  const remove = useCallback((text: string, change: () => void, place = 'main') => {
    const before = snapshotCart();
    change();
    setLast({ text, cart: before, place, at: Date.now() });
  }, []);

  const messageAt = (place = 'main') =>
    last?.place === place ? (
    <Dismissible key={last.at} onGone={() => setLast(null)} className="rounded-xl border border-ink/18 py-1 pr-2 pl-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
      <span>{last.text}</span>
      <button
        className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-[0.18em]"
        type="button"
        onClick={() => {
          restoreCart(last.cart);
          setLast(null);
        }}
      >
        Undo
      </button>
    </div>
    </Dismissible>
    ) : null;

  return { remove, messageAt };
}
