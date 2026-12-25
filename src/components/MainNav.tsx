'use client';

import Logo from '@/components/Logo';

import { Menu, Moon, Sun, X } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import CartLink from '@/components/CartLink';
import { toggleTheme } from '@/lib/theme';

const navLinks = (shop: boolean) => [
  { href: '/', label: 'Home' },
  { href: '/services/', label: 'Services' },
  ...(shop ? [{ href: '/shop/', label: 'Shop' }] : []),
  { href: '/about/', label: 'About' },
  { href: '/contact/', label: 'Contact' },
];

export type Visitor = 'guest' | 'client' | 'admin';

// Signed out: Log in. Signed in: their account, or Ruth's dashboard.
const ACCOUNT_LINK: Record<Visitor, { href: string; label: string }> = {
  guest: { href: '/login/', label: 'Log in' },
  client: { href: '/account/', label: 'My account' },
  admin: { href: '/admin/', label: 'Dashboard' },
};

const normalize = (path: string) => path.replace(/\/$/, '') || '/';

export default function MainNav({ siteName, visitor, shop, paused }: { siteName: string; visitor: Visitor; shop: boolean; paused: boolean }) {
  const path = normalize(usePathname());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  // While the site is paused, only the pages that are still open.
  const nav = paused ? [{ href: '/contact/', label: 'Contact' }] : navLinks(shop);
  const links = [...nav, ACCOUNT_LINK[visitor]].map((item) => (
    <li key={item.href}>
      <Link
        className="block py-3 no-underline underline-offset-[0.4em] hover:text-gold aria-[current=page]:underline aria-[current=page]:decoration-gold lg:py-2"
        href={item.href}
        aria-current={normalize(item.href) === path ? 'page' : undefined}
        onClick={() => setOpen(false)}
      >
        {item.label}
      </Link>
    </li>
  ));

  return (
    <header
      className="site-header absolute inset-x-(--gutter) top-[max(0.75rem,env(safe-area-inset-top))] z-30 mx-auto max-w-[calc(var(--max)-2*var(--gutter))]"
      // On the home page the hero photo runs up behind the header on phones, so the logo and icons turn light.
      data-over={path === '/' ? 'photo' : undefined}
    >
      <div className="flex items-center justify-between gap-1.5 py-[0.4375rem] lg:gap-3">
        <Link className="text-[1rem] leading-none font-medium tracking-[-0.01em] lg:text-[1.0625rem] whitespace-nowrap no-underline" href="/">
          <Logo className="brand-logo-site" />
        </Link>
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex gap-[clamp(1rem,2.5vw,2rem)] text-[0.9375rem] font-medium">{links}</ul>
        </nav>
        <div className="flex items-center lg:gap-1">
          {!paused && <CartLink />}
          <button
            className="grid size-11 cursor-pointer place-items-center rounded-full max-lg:w-9 hover:text-gold"
            type="button"
            aria-label="Switch between white and dark mode"
            onClick={toggleTheme}
          >
            <Icon icon={Moon} size="header" className="theme-moon" />
            
            <Icon icon={Sun} size="header" className="theme-sun" />
          </button>
          <button
            className="grid size-11 cursor-pointer place-items-center rounded-full max-lg:w-10 lg:hidden"
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon icon={open ? X : Menu} size="header" />
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Menu" className="glass glass-dim mt-2 px-6 py-3 lg:hidden">
          <ul className="divide-y divide-ink/15 text-[1.0625rem] font-medium">{links}</ul>
          {visitor === 'guest' && !paused && (
            <p className="border-t border-ink/15 py-3 text-[0.9375rem] text-soft">
              New here?{' '}
              <Link className="font-medium text-ink" href="/signup/" onClick={() => setOpen(false)}>
                Create an account
              </Link>
            </p>
          )}
          {!paused && (<Link
            className="btn my-3 w-full min-[22.01rem]:hidden"
            href="/appointments/"
            onClick={() => setOpen(false)}
          >
            Book now
          </Link>)}
        </nav>
      )}
    </header>
  );
}
