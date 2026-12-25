import { ShoppingBag, Bell, CalendarDays, ChevronLeft, House, LayoutGrid, Lock, LogOut, Menu, MessageSquare, Plus, Receipt, TicketPercent, UserRound, X } from 'lucide-react';
import { Icon } from '@/components/icons';
import Link from 'next/link';
import type { ReactNode } from 'react';

// The client account menu, shared by the sidebar, the phone tab bar and the phone menu.

export const ICONS = {
  home: <Icon icon={House} size="nav" />,
  cart: <Icon icon={ShoppingBag} size="nav" />,
  overview: <Icon icon={LayoutGrid} size="nav" />,
  calendar: <Icon icon={CalendarDays} size="nav" />,
  receipt: <Icon icon={Receipt} size="nav" />,
  tag: <Icon icon={TicketPercent} size="nav" />,
  chat: <Icon icon={MessageSquare} size="nav" />,
  person: <Icon icon={UserRound} size="nav" />,
  lock: <Icon icon={Lock} size="nav" />,
  plus: <Icon icon={Plus} size="nav" />,
  bell: <Icon icon={Bell} size="nav" />,
  out: <Icon icon={LogOut} size="nav" />,
  menu: <Icon icon={Menu} size="nav" />,
  close: <Icon icon={X} size="nav" />,
  back: <Icon icon={ChevronLeft} size="nav" />,
};

export type ClientView = 'overview' | 'appointments' | 'payments' | 'offers' | 'messages' | 'profile' | 'settings' | 'account';

export const CLIENT_LINKS: { view: ClientView; label: string; icon: ReactNode }[] = [
  { view: 'overview', label: 'My appointments', icon: ICONS.calendar },
  { view: 'payments', label: 'Payments', icon: ICONS.receipt },
  { view: 'offers', label: 'My offers', icon: ICONS.tag },
  { view: 'messages', label: 'Messages', icon: ICONS.chat },
  { view: 'profile', label: 'My profile', icon: ICONS.person },
  { view: 'settings', label: 'Account settings', icon: ICONS.lock },
];

export const viewHref = (view: ClientView) => (view === 'overview' ? '/account/' : `/account/?view=${view}`);

// Which phone tab lights up: the Account tab covers the profile and settings pages too.
export type ClientTab = 'overview' | 'payments' | 'offers' | 'messages' | 'account';
export const tabFor = (view: ClientView): ClientTab =>
  view === 'profile' || view === 'settings' ? 'account' : view === 'appointments' ? 'overview' : view;

function Badge({ count }: { count: number }) {
  return (
    <span className="grid min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[0.75rem] leading-5 font-medium text-[var(--btn-ink)]">
      <span className="sr-only">, unread: </span>
      {count > 99 ? '99+' : count}
    </span>
  );
}

// The bar along the bottom of a phone. The booking pages show it too, so it doesn't vanish mid-booking.
// Five tabs at most, so the labels stay readable. Home has the Book appointment button.
export function ClientTabBar({ active, unread, offers }: { active: ClientTab | null; unread: number; offers: boolean }) {
  const tabs: { tab: ClientTab; label: string; href: string; icon: ReactNode }[] = [
    { tab: 'overview', label: 'Home', href: '/account/', icon: ICONS.home },
    { tab: 'payments', label: 'Payments', href: viewHref('payments'), icon: ICONS.receipt },
    { tab: 'offers', label: 'Offers', href: viewHref('offers'), icon: ICONS.tag },
    { tab: 'messages', label: 'Messages', href: viewHref('messages'), icon: ICONS.chat },
    { tab: 'account', label: 'Account', href: viewHref('account'), icon: ICONS.person },
  ];
  return (
    <nav className="admin-tabbar client-tabbar" aria-label="Your account" data-client-tabs>
      {tabs.filter((tab) => offers || tab.tab !== 'offers').map((tab) => (
        <Link key={tab.tab} className="admin-tab relative" href={tab.href} aria-current={tab.tab === active ? 'page' : undefined}>
          {tab.icon}
          <span>{tab.label}</span>
          {tab.tab === 'messages' && unread > 0 && (
            <span className="absolute top-0.5 left-1/2 ml-1.5">
              <Badge count={unread} />
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export { Badge as ClientBadge };
