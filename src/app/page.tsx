import { hasFeature } from '@/lib/platform';
import Link from 'next/link';
import BookingDemo from '@/components/BookingDemo';
import BraidPicker from '@/components/BraidPicker';
import LooksStrip from '@/components/LooksStrip';
import Photo from '@/components/Photo';
import { photos } from '@/data/photos';
import {
  braids,
  cornrows,
  curls,
  groupDescriptions,
  lengths,
  locs,
  moreStyles,
  naturalMen,
  naturalWomen,
  type Priced,
} from '@/data/services';
import { salon } from '@/data/salon';
import { site } from '@/data/site';
import PriceSync from '@/components/PriceSync';
import { loadPrices } from '@/lib/prices';
import { getSettings } from '@/lib/settings';
import { getGallery } from '@/lib/gallery';
import { pageMeta } from '@/lib/metadata';
import { RevealHeading } from '@/components/Reveal';
import OfferCard from '@/components/OfferCard';
import AccountDemo from '@/components/AccountDemo';
import WaitlistDemo from '@/components/WaitlistDemo';
import { getBannerOffer } from '@/lib/coupons';
import { CalendarCheck, CalendarDays, Gem, ShieldCheck, Star, Tag } from 'lucide-react';
import { Icon } from '@/components/icons';

const HERO_ICON = {
  calendar: <Icon icon={CalendarDays} />,
  tag: <Icon icon={Tag} />,
};

// The four reasons under the hero, from salon.json. Each one must be true of the salon's service.
const REASON_ICONS = [CalendarCheck, ShieldCheck, Star, Gem];
const REASONS = salon.text.reasons
  .slice(0, REASON_ICONS.length)
  .map((label, index) => ({ label, icon: <Icon icon={REASON_ICONS[index]} size="header" /> }));

export const metadata = pageMeta(
  `${salon.search.homeTitle} | ${site.name}`,
  salon.search.home,
  '/',
);

// Worked out from the price lists, so these can't drift from the Services page.
// Hidden styles don't count. A group with nothing showing gets no row.
const lowest = (items: Priced[]) => Math.min(...items.filter((item) => !item.hidden).map((item) => item.price));
const allLengths = (table: Record<number, Partial<Record<string, Priced>>>) =>
  lengths.flatMap(({ inches }) => Object.values(table[inches]) as Priced[]);

// Worked out each time the page is made, so they follow the prices Ruth sets.
const serviceRows = () => [
  {
    name: 'Braids and twists',
    note: 'Shoulder to butt length',
    from: lowest(allLengths(braids)),
  },
  {
    name: 'Cornrows',
    note: 'Shoulder to butt length',
    from: lowest(allLengths(cornrows)),
  },
  {
    name: 'Curls',
    note: groupDescriptions.curls,
    from: lowest(curls.flatMap((style) => Object.values(style.prices) as Priced[])),
  },
  {
    name: 'More styles',
    note: groupDescriptions.more,
    from: lowest(moreStyles),
  },
  {
    name: 'Natural hair',
    note: groupDescriptions.natural,
    from: lowest([...naturalWomen, ...naturalMen]),
  },
  { name: 'Locs', note: groupDescriptions.locs, from: lowest(locs) },
];

const looks = [
  { photo: photos.fullLength, caption: 'Natural afro' },
  { photo: photos.twistUpdo, caption: 'Twist updo' },
  { photo: photos.man, caption: "Men's cornrows" },
  { photo: photos.updo, caption: 'Braided updo' },
  { photo: photos.longBraids, caption: 'Waist-length braids' },
  { photo: photos.duo, caption: 'Chunky braids and afro' },
  { photo: photos.swirlBraids, caption: 'Swirl braids' },
  { photo: photos.group, caption: 'Mixed styles' },
];

export default async function Home() {
  const [prices, settings, uploads, offer, waitlist] = await Promise.all([loadPrices(), getSettings(), getGallery(), getBannerOffer().catch(() => null), hasFeature('waitlist')]);
  const services = serviceRows().filter((service) => Number.isFinite(service.from));
  return (
    <>
      <PriceSync prices={prices} />
      <section className="hero">
        <div className="hero-photo">
          <Photo photo={photos.boxBraids} sizes="(min-width: 60rem) 62vw, 100vw" eager />
        </div>
        <div className="wrap hero-inner max-lg:px-0">
          <div className="glass glass-dim hero-sheet">
            <RevealHeading as="h1" now className="text-[clamp(2rem,8.5vw,2.75rem)] lg:text-[clamp(2.25rem,4.5vw,3.5rem)]">
              {settings.homeHeadline}
            </RevealHeading>
            <p className="lede mt-[0.875rem] mb-6" data-reveal-now="fade">
              {settings.homeIntro}
            </p>
            <div className="grid grid-cols-2 gap-[0.625rem] sm:flex sm:flex-wrap">
              <Link className="btn gap-2 !px-3 whitespace-nowrap sm:!px-5" href="/appointments/">
                {HERO_ICON.calendar}
                Book now
              </Link>
              <Link className="btn btn-outline gap-2 !px-3 whitespace-nowrap sm:!px-5" href="/services/">
                {HERO_ICON.tag}
                See prices
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Ruth's running offer, if she has one on, then why book with her. */}
      <div className="wrap mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:mt-10">
        {offer && <OfferCard offer={offer} />}
        <ul className="reasons" aria-label={`Why book with ${site.owner}`}>
          {REASONS.map((reason) => (
            <li key={reason.label}>
              <span className="icon-box">{reason.icon}</span>
              {reason.label}
            </li>
          ))}
        </ul>
      </div>

      <section className="py-(--section)" aria-labelledby="services-title">
        <div className="wrap lap">
          <div className="lap-photo">
            <Photo className="photo" photo={photos.duo} sizes="(min-width: 60rem) 56vw, 100vw" />
          </div>
          <div className="glass glass-dim lap-panel">
            <RevealHeading id="services-title">Services</RevealHeading>
            <ul className="rows mt-[1.125rem]">
              {services.map((service) => (
                <li key={service.name}>
                  <div>
                    <div>
                      <b>{service.name}</b>
                      <small>{service.note}</small>
                    </div>
                    <span className="row-price">
                      {service.name === 'Locs' ? '' : 'from '}${service.from}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4">
              <Link className="inline-flex min-h-11 items-center" href="/services/">
                See all prices
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className="pt-(--section)">
        <div className="wrap grid gap-x-[clamp(2rem,6vw,6rem)] gap-y-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <RevealHeading className="lg:col-start-1 lg:row-start-1">How booking works</RevealHeading>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <BookingDemo />
          </div>
          <div className="lg:col-start-1 lg:row-start-2">
            <ol className="steps mt-0 lg:grid-cols-1">
              <li className="glass">
                <i data-reveal="fade">1</i>
                <h3 data-reveal="fade">Choose your style</h3>
                <p data-reveal="fade">Add your styles, then extras like beads or a wash.</p>
              </li>
              <li className="glass">
                <i data-reveal="fade">2</i>
                <h3 data-reveal="fade">Choose a time and pay</h3>
                <p data-reveal="fade">Pick a time and pay a {site.depositPercent}% non-refundable deposit.</p>
              </li>
              <li className="glass">
                <i data-reveal="fade">3</i>
                <h3 data-reveal="fade">Get your hair done</h3>
                <p data-reveal="fade">You pay for the style, not by the hour.</p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* After booking: the client's own account, and the waitlist for full days. */}
      <section className="pt-(--section)" aria-labelledby="after-title">
        <div className="wrap grid gap-x-[clamp(2rem,6vw,6rem)] gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
          <div className="lg:order-2">
            <RevealHeading id="after-title">Your bookings, in one place</RevealHeading>
            <ul className="feature-list mt-6">
              <li>
                <b>See your next visit</b>
                <span>Time, style and what’s left to pay.</span>
              </li>
              <li>
                <b>Ask to move it</b>
                <span>Pick a new time. {site.owner} confirms by email.</span>
              </li>
              {waitlist && (
                <li>
                  <b>Join the waitlist</b>
                  <span>Full day? Get a time held for 2 hours when one opens.</span>
                </li>
              )}
            </ul>
            {waitlist && (
              <div className="mt-8 max-lg:mx-auto max-lg:max-w-[25rem]">
                <WaitlistDemo />
              </div>
            )}
          </div>
          <div className="lg:order-1">
            <AccountDemo />
          </div>
        </div>
      </section>

      <BraidPicker />

      <section className="pt-(--section)" aria-labelledby="work-title">
        <div className="wrap">
          <RevealHeading id="work-title">A few looks</RevealHeading>
        </div>
        <div className="mt-[1.625rem]">
          <LooksStrip looks={[...uploads.map((upload) => ({ upload, caption: upload.caption })), ...looks]} />
        </div>
      </section>

      {site.reviews.length > 0 && (
        <section className="pt-(--section)">
          <div className="wrap">
            <RevealHeading>What clients say</RevealHeading>
            <ul className="steps">
              {site.reviews.map((review) => (
                <li key={review.name} className="glass">
                  <blockquote className="text-[1.125rem] leading-[1.5]">{review.quote}</blockquote>
                  <p className="mt-3">{review.name}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
