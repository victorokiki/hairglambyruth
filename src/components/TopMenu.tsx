'use client';

import { Menu, X } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';

export type MenuItem = { href: string; label: string; icon: ReactNode; current?: boolean; badge?: number };

// The menu icon at the top of a phone screen, for the client account and Ruth's admin.
// Three lines while shut, an X while open. It closes after a page is chosen, on a tap
// outside it, or on Escape.
export default function TopMenu({ items, footer, label = 'Menu' }: { items: MenuItem[]; footer?: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const search = useSearchParams().toString();

  // A new page or view closes it.
  useEffect(() => setOpen(false), [path, search]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        className="grid size-11 cursor-pointer place-items-center rounded-full"
        aria-label={open ? 'Close menu' : label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon icon={open ? X : Menu} size="header" />
      </button>
      {open && (
        <nav className="glass glass-dim absolute top-12 right-0 z-50 max-h-[75dvh] w-64 overflow-y-auto overscroll-contain no-scrollbar p-2" aria-label={label}>
          <ul className="grid gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link className="admin-link" href={item.href} aria-current={item.current ? 'page' : undefined} onClick={() => setOpen(false)}>
                  {item.icon}
                  {item.label}
                  {item.badge ? (
                    <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[0.75rem] leading-5 font-medium text-[var(--btn-ink)]">
                      <span className="sr-only">, unread: </span>
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
          {footer && <div className="mt-1 grid gap-1 border-t border-ink/18 pt-1">{footer}</div>}
        </nav>
      )}
    </div>
  );
}
