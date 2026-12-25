'use client';
import { useRouter } from 'next/navigation';
import { restoreCart, snapshotCart, useCart } from '@/lib/cart';
import { MAX_STYLES } from '@/data/services';
export default function BookAgain({ ids, extras }: { ids: string[]; extras: string[] }) {
  const router = useRouter();
  const cart = useCart();
  const full = new Set([...cart.styles, ...ids]).size > MAX_STYLES;
  return <button className="btn btn-outline" disabled={full} type="button" onClick={() => {
    const saved = snapshotCart();
    restoreCart({ ...saved, styles: [...new Set([...saved.styles, ...ids])], addOns: [...new Set([...saved.addOns, ...extras])], start: null });
    router.push('/cart/');
  }}>{full ? 'Cart has too many styles' : 'Book again'}</button>;
}
