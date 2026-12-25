import Link from 'next/link';
import { signOut } from '@/app/account/actions';
import ThemeSwitch from '@/components/ThemeSwitch';
import { linksFor, PHONE_TABS } from '@/components/admin/admin-links';
import { getPlatform } from '@/lib/platform';
import { requireTeam } from '@/lib/session';
import { privateMeta } from '@/components/auth/AuthPage';
import { waitlistCount } from '@/lib/waitlist';

export const metadata = privateMeta('More');

// On a phone, every page that isn't in the bottom bar. Worked out from the menu itself, so a new
// page always shows here.
export default async function More() {
  const user = await requireTeam();
  const [waiting, { off }] = await Promise.all([waitlistCount(), getPlatform()]);
  const links = linksFor(user.role, off).filter((link) => !PHONE_TABS.includes(link.href));
  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5">
      <h1 className="admin-title">More</h1>
      <ul className="glass glass-dim grid gap-1 p-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link className="admin-link" href={link.href}>
              {link.icon}
              {link.label}
              {link.href === '/admin/waitlist/' && waiting > 0 && (
                <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[0.75rem] leading-5 font-medium text-[var(--btn-ink)]">
                  <span className="sr-only">, waiting: </span>
                  {waiting}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <ul className="glass glass-dim grid gap-1 p-2">
        <li>
          <ThemeSwitch />
        </li>
        <li>
          <form action={signOut}>
            <button className="admin-link w-full cursor-pointer text-left" type="submit">
              Log out
            </button>
          </form>
        </li>
      </ul>
    </div>
  );
}
