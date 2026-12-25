'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { restoreCart, snapshotCart } from '@/lib/cart';

export const CLAIM_KEY = 'hairglam-claim';

// Puts the offered time and the styles they joined with into the cart, then opens it to pay.
// Products already in the cart stay. The claim is remembered so the cart shows the held time as open.
export default function ClaimOffer({ token, start, styles, addOns }: { token: string; start: string; styles: string[]; addOns: string[] }) {
  const router = useRouter();
  useEffect(() => {
    try {
      window.localStorage.setItem(CLAIM_KEY, token);
    } catch {
      // Without storage the cart can't show the held time, so it says so there.
    }
    restoreCart({ ...snapshotCart(), styles, addOns, start });
    router.replace('/cart/');
  }, [router, token, start, styles, addOns]);
  return <p className="mt-4 text-soft">Opening your cart&hellip;</p>;
}
