import { salon } from '@/data/salon';

// The salon's details, as the rest of the site uses them. Change them in salon/salon.json.
export const site = {
  name: salon.name,
  owner: salon.owner,
  url: salon.url.replace(/\/$/, ''),
  city: salon.city,
  region: salon.region,
  // "Kamloops, BC" and "Kamloops, British Columbia".
  place: `${salon.city}, ${salon.regionCode}`,
  area: `${salon.city}, ${salon.region}`,
  timeZone: salon.timeZone,
  instagram: salon.instagram,
  tiktok: salon.tiktok,
  depositPercent: salon.depositPercent,
  reviews: salon.reviews ?? [],
};

// Where emails and Stripe link back to. Set SITE_URL when running anywhere but the live site.
export const siteUrl = () => (process.env.SITE_URL ?? site.url).replace(/\/$/, '');
