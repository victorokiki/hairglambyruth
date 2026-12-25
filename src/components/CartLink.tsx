'use client';

import { ShoppingBag } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { cartCount, useCart } from '@/lib/cart';

export default function CartLink() {
  const count = cartCount(useCart());
  return (
    <Link
      className="relative grid size-11 place-items-center rounded-full no-underline max-md:w-9 hover:text-gold"
      href="/cart/"
      aria-label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart, empty'}
    >
      <Icon icon={ShoppingBag} size="header" />
      {count > 0 && (
        <span className="absolute top-0.5 right-0 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-[var(--btn)] px-1 text-[0.6875rem] leading-none font-semibold text-[var(--btn-ink)]">
          {count}
        </span>
      )}
    </Link>
  );
}
