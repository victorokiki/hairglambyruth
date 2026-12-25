import MainNav, { type Visitor } from '@/components/MainNav';
import { shopOpen } from '@/data/products';
import { site } from '@/data/site';
import { getPlatform } from '@/lib/platform';
import { currentUserIfAvailable, isTeam } from '@/lib/session';

// The menu's last link depends on who's looking: Log in, My account, or Ruth's dashboard.
export default async function Header() {
  const [user, platform] = await Promise.all([currentUserIfAvailable(), getPlatform()]);
  const visitor: Visitor = !user ? 'guest' : isTeam(user.role) ? 'admin' : 'client';
  return <MainNav siteName={site.name} visitor={visitor} shop={shopOpen && !platform.off.includes('shop')} paused={platform.status === 'suspended'} />;
}
