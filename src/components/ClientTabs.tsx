import { type ClientTab, ClientTabBar } from '@/components/client-links';
import { clientUnreadCount } from '@/lib/client-account';
import { hasFeature } from '@/lib/platform';
import { currentUserIfAvailable, isTeam } from '@/lib/session';

// The account tab bar on pages outside the account, for a signed-in client on a phone.
// Visitors and Ruth see the normal site.
export default async function ClientTabs({ active }: { active: ClientTab | null }) {
  const user = await currentUserIfAvailable();
  if (!user || isTeam(user.role)) return null;
  const unread = await clientUnreadCount(user.email.toLowerCase()).catch(() => 0);
  return <ClientTabBar active={active} unread={unread} offers={await hasFeature('coupons')} />;
}
