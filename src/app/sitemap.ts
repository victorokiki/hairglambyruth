import type { MetadataRoute } from 'next';
import { site } from '@/data/site';

export const dynamic = 'force-dynamic';

const PAGES = ['', 'services/', 'appointments/', 'about/', 'contact/', 'terms/', 'privacy/', 'cookies/', 'refunds/'];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: `${site.url}/${page}` }));
}
