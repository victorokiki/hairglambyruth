'use client';

import Logo from '@/components/Logo';

import { Bell } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { linksFor, MORE, PHONE_TABS } from '@/components/admin/admin-links';
import type { Feature } from '@/lib/features';
import TopMenu from '@/components/TopMenu';

// How many need looking at: unread messages, or people on the waitlist.
type Counts = Record<string, number>;

function Badge({ count, what = 'unread' }: { count: number; what?: string }) {
  return (
    <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[0.75rem] leading-5 font-medium text-[var(--btn-ink)]">
      <span className="sr-only">, {what}: </span>
      {count > 99 ? '99+' : count}
    </span>
  );
}

// On phones, where the sidebar is hidden: the name, a bell for messages, and a menu of every page.
export function AdminTopBar({ footer, unread, counts = {}, role, off }: { footer: ReactNode; unread: number; counts?: Counts; role: string | null | undefined; off: Feature[] }) {
  const path = usePathname();
  return (
    <div className="client-top min-[60rem]:hidden">
      <Link className="flex items-center no-underline" href="/admin/">
        <Logo />
      </Link>
      <div className="flex items-center">
        <Link className="relative grid size-11 place-items-center rounded-full" href="/admin/messages/" aria-label={`Messages${unread ? `, ${unread} unread` : ''}`}>
          <Icon icon={Bell} size="header" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5">
              <Badge count={unread} />
            </span>
          )}
        </Link>
        <TopMenu
          label="Admin menu"
          items={linksFor(role, off).map((link) => ({
            href: link.href,
            label: link.label,
            icon: link.icon,
            current: isActive(path, link.href),
            badge: counts[link.href] || undefined,
          }))}
          footer={footer}
        />
      </div>
    </div>
  );
}

const isActive = (path: string, href: string) => (href === '/admin/' ? path === '/admin' || path === '/admin/' : path.startsWith(href.slice(0, -1)));

// A sidebar on computers, and a bar along the bottom on phones, where Ruth's thumb is.
export default function AdminNav({ footer, unread, counts = {}, role, off }: { footer: ReactNode; unread: number; counts?: Counts; role: string | null | undefined; off: Feature[] }) {
  const path = usePathname();
  return (
    <>
      <nav className="admin-sidebar" aria-label="Admin">
        <Link className="mb-6 flex items-center px-3 no-underline" href="/admin/">
          <Logo />
        </Link>
        <ul className="grid gap-1">
          {linksFor(role, off).map((link) => (
            <li key={link.href}>
              <Link className="admin-link" href={link.href} aria-current={isActive(path, link.href) ? 'page' : undefined}>
                {link.icon}
                {link.label}
                {counts[link.href] > 0 && <Badge count={counts[link.href]} what={link.href === '/admin/messages/' ? 'unread' : 'waiting'} />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid gap-1 border-t border-ink/18 pt-4">{footer}</div>
      </nav>
      <nav className="admin-tabbar" aria-label="Admin">
        {[...linksFor(role, off).filter((link) => PHONE_TABS.includes(link.href)), MORE].map((link) => {
          const onMore = link === MORE && !PHONE_TABS.some((href) => isActive(path, href));
          // More carries the count for the pages inside it, such as the waitlist.
          const count =
            link === MORE
              ? linksFor(role, off)
                  .filter((item) => !PHONE_TABS.includes(item.href))
                  .reduce((sum, item) => sum + (counts[item.href] ?? 0), 0)
              : link.href === '/admin/messages/'
                ? unread
                : 0;
          return (
            <Link
              key={link.href}
              className="admin-tab relative"
              href={link.href}
              aria-current={isActive(path, link.href) || onMore ? 'page' : undefined}
            >
              {link.icon}
              <span>{link.short}</span>
              {count > 0 && (
                <span className="absolute top-1 left-1/2 ml-2">
                  <Badge count={count} what={link === MORE ? 'waiting' : 'unread'} />
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
