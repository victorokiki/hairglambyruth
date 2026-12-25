import { LogOut, Plus, Search } from 'lucide-react';
import { Icon } from '@/components/icons';
import type { ReactNode } from 'react';
import { signOut } from '@/app/account/actions';
import ThemeSwitch from '@/components/ThemeSwitch';
import AdminNav, { AdminTopBar } from '@/components/admin/AdminNav';
import './admin-type.css';
import './admin-system.css';
import './admin-sheet.css';
import './admin-look.css';
import Link from 'next/link';
import { site } from '@/data/site';
import { unreadCount } from '@/lib/messages';
import { getPlatform } from '@/lib/platform';
import { requireTeam } from '@/lib/session';
import { waitlistCount } from '@/lib/waitlist';

// Ruth's admin area: its own menu, without the public site's header and footer.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Ruth and her team. Pages and actions that are Ruth's alone check again for her.
  const user = await requireTeam();
  const [unread, waiting, platform] = await Promise.all([unreadCount().catch(() => 0), waitlistCount(), getPlatform()]);
  const counts = { '/admin/messages/': unread, '/admin/waitlist/': waiting };
  const footer = (
    <>
      <ThemeSwitch />
      <form action={signOut}>
        <button className="admin-link w-full cursor-pointer text-left" type="submit">
          <Icon icon={LogOut} size="nav" />
          Log out
        </button>
      </form>
    </>
  );
  return (
    <div className="admin-shell" data-admin>
      <AdminNav unread={unread} counts={counts} footer={footer} role={user.role} off={platform.off} />
      <div className="admin-main">
        <AdminTopBar unread={unread} counts={counts} footer={footer} role={user.role} off={platform.off} />
        <div className="n-top">
          <span className="font-medium">{site.name}</span>
          <form action="/admin/clients/" role="search">
            <Icon icon={Search} size="button" />
            <input type="search" name="q" placeholder="Search clients" aria-label="Search clients" />
          </form>
          <Link className="btn gap-2" href="/admin/schedule/new/">
            <Icon icon={Plus} size="button" />
            New booking
          </Link>
        </div>
        {platform.status === 'suspended' && (
          <div role="status" className="glass glass-dim mb-4 max-w-[80rem] px-5 py-4">
            <p className="font-medium text-alert">Your website is paused</p>
            <p className="mt-1">New clients can’t book online. Existing bookings, payments and reminders still work.</p>
            {platform.note && <p className="mt-1">{platform.note}</p>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
