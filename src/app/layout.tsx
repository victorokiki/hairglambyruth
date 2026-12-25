import type { Metadata, Viewport } from 'next';
import { Suspense, type ReactNode } from 'react';
import KeepScroll from '@/components/KeepScroll';
import { Inter } from 'next/font/google';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import OfferDock from '@/components/OfferDock';
import ScrollReveal, { motionScript } from '@/components/ScrollReveal';
import { themeScript } from '@/lib/theme';
import { COLOUR_NAMES, salon, salonForBrowser } from '@/data/salon';
import { shopOpen } from '@/data/products';
import { site } from '@/data/site';
import { hasFeature } from '@/lib/platform';
import './globals.css';

// Every page reads Ruth's current prices, text and settings, so none are frozen when the site is built.
export const dynamic = 'force-dynamic';

const inter = Inter({
  // 700 and 800 are for the sale offer, the one place that shouts.
  weight: ['400', '500', '600', '700', '800'],
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  icons: {
    // The H tile: browser tabs, bookmarks, and Android when the site is added to the home screen.
    icon: [
      // The classic file first: Safari's tab overview and older browsers look for it.
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
      { url: '/favicon-16.png?v=2', type: 'image/png', sizes: '16x16' },
      { url: '/favicon-32.png?v=2', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-48.png?v=2', type: 'image/png', sizes: '48x48' },
      { url: '/icon-192.png?v=2', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png?v=2', type: 'image/png', sizes: '512x512' },
    ],
    // The icon an iPhone uses when the site is added to the home screen.
    apple: { url: '/apple-touch-icon.png?v=2', sizes: '180x180' },
  },
  description: salon.search.other,
};

export const viewport: Viewport = {
  // The page runs edge to edge on iPhones; headers and tab bars pad themselves clear of the notch
  // and the home bar with env(safe-area-inset-*).
  // No fixed theme colour: it painted the iPhone's status-bar area a flat shade that didn't match the
  // page's own background (and ignored the site's own light/dark switch). Without it, the page shows
  // through edge to edge, so the top of the screen is one colour with the header.
  viewportFit: 'cover',
};

const business = {
  '@context': 'https://schema.org',
  '@type': 'HairSalon',
  name: site.name,
  url: site.url,
  image: new URL('/share.jpg', site.url).href,
  address: {
    '@type': 'PostalAddress',
    addressLocality: site.city,
    addressRegion: salon.regionCode,
    addressCountry: salon.country,
  },
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: salon.hours.days,
    opens: salon.hours.opens,
    closes: salon.hours.closes,
  },
  sameAs: [site.instagram, site.tiktok].filter(Boolean),
};

// The salon's own colours, if salon.json has any, put over the standard ones in globals.css.
function colourStyles() {
  const rules = (theme: 'light' | 'dark') =>
    COLOUR_NAMES.flatMap((name) => {
      const value = salon.colours?.[theme]?.[name];
      return value && !/[;{}<>]/.test(value) ? [`--${name}:${value}`] : [];
    }).join(';');
  const [light, dark] = [rules('light'), rules('dark')];
  if (!light && !dark) return null;
  return `:root{${light}}:root[data-theme='dark']{${dark}}@media (prefers-color-scheme:dark){:root:not([data-theme]){${dark}}}`;
}
const colours = colourStyles();

export default async function RootLayout({ children }: { children: ReactNode }) {
  const shop = shopOpen && (await hasFeature('shop'));
  return (
    <html lang="en-CA" className={inter.variable} data-salon={salonForBrowser} suppressHydrationWarning>
      <body>
        {colours && <style dangerouslySetInnerHTML={{ __html: colours }} />}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
        <ScrollReveal />
        <Suspense fallback={null}>
          <KeepScroll />
        </Suspense>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, '\\u003c') }}
        />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main" className="site-main">{children}</main>
        <Footer />
        <OfferDock shop={shop} />
      </body>
    </html>
  );
}
