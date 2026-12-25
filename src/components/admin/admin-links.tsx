import { CalendarDays, ChartNoAxesColumn, Clock3, CreditCard, Globe, LayoutDashboard, LayoutGrid, Mail, Scissors, Settings2, TicketPercent, UserCog, Users } from 'lucide-react';
import { Icon } from '@/components/icons';
import type { Feature } from '@/lib/features';

// The admin menu, shared by the sidebar, the phone bar and the More page.


export const ADMIN_LINKS = [
  { href: '/admin/', label: 'Dashboard', short: 'Today', icon: <Icon icon={LayoutDashboard} size="nav" /> },
  {
    href: '/admin/schedule/',
    label: 'Appointments',
    short: 'Calendar',
    icon: <Icon icon={CalendarDays} size="nav" />,
  },
  {
    href: '/admin/waitlist/',
    label: 'Waitlist',
    short: 'Waitlist',
    icon: <Icon icon={Clock3} size="nav" />,
  },
  {
    href: '/admin/clients/',
    label: 'Clients',
    short: 'Clients',
    icon: <Icon icon={Users} size="nav" />,
  },
  {
    href: '/admin/messages/',
    label: 'Messages',
    short: 'Messages',
    icon: <Icon icon={Mail} size="nav" />,
  },
  {
    href: '/admin/services/',
    label: 'Services and prices',
    short: 'Prices',
    icon: <Icon icon={Scissors} size="nav" />,
  },
  {
    href: '/admin/website/',
    label: 'Website',
    short: 'Website',
    icon: <Icon icon={Globe} size="nav" />,
  },
  {
    href: '/admin/payments/',
    label: 'Payments',
    short: 'Payments',
    icon: <Icon icon={CreditCard} size="nav" />,
  },
  {
    href: '/admin/coupons/',
    label: 'Coupons',
    short: 'Coupons',
    icon: <Icon icon={TicketPercent} size="nav" />,
  },
  {
    href: '/admin/settings/',
    label: 'Settings',
    short: 'Settings',
    icon: <Icon icon={Settings2} size="nav" />,
  },
  { href: '/admin/reports/', label: 'Reports', short: 'Reports', icon: <Icon icon={ChartNoAxesColumn} size="nav" /> },
  {
    href: '/admin/team/',
    label: 'Team',
    short: 'Team',
    icon: <Icon icon={UserCog} size="nav" />,
  },
];

// Pages only Ruth sees. Her team gets everything else.
const OWNER_ONLY = ['/admin/services/', '/admin/website/', '/admin/payments/', '/admin/coupons/', '/admin/settings/', '/admin/reports/', '/admin/team/'];
// Pages for a feature the super admin has turned off aren't listed. The feature's name is its address.
export const linksFor = (role: string | null | undefined, off: Feature[]) =>
  ADMIN_LINKS.filter((link) => (role === 'admin' || !OWNER_ONLY.includes(link.href)) && !off.some((feature) => link.href === `/admin/${feature}/`));

// The phone bar has room for five, so the rest live on the More page.
export const PHONE_TABS = ['/admin/', '/admin/schedule/', '/admin/clients/', '/admin/messages/'];
export const MORE = {
  href: '/admin/more/',
  short: 'More',
  icon: <Icon icon={LayoutGrid} size="nav" />,
};

