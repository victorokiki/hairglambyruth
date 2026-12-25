import Link from 'next/link';
import { site } from '@/data/site';
import HideOnAuthPages from '@/components/HideOnAuthPages';
import SocialLinks from '@/components/SocialLinks';
import { getSettings } from '@/lib/settings';

const legal = [
  ['/terms/', 'Terms'],
  ['/privacy/', 'Privacy'],
  ['/cookies/', 'Cookies'],
  ['/refunds/', 'Refunds'],
];

export default async function Footer() {
  const settings = await getSettings();
  return (
    <footer className="site-footer pt-(--section) pb-5">
      <div className="wrap">
        {/* The page links live in the header menu, so the footer keeps only the socials and the small print. */}
        <div className="flex flex-col items-center gap-2">
          <HideOnAuthPages>
            <SocialLinks />
          </HideOnAuthPages>
          {(settings.phone || settings.email) && (
            <p className="flex flex-wrap justify-center gap-x-5 text-[0.9375rem]">
              {settings.phone && (
                <a className="inline-flex min-h-11 items-center" href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>
                  {settings.phone}
                </a>
              )}
              {settings.email && (
                <a className="inline-flex min-h-11 items-center" href={`mailto:${settings.email}`}>
                  {settings.email}
                </a>
              )}
            </p>
          )}
        </div>
        <div className="mt-[1.375rem] border-t border-ink/15 pt-5 text-center text-[0.906rem] text-soft">
          <ul className="flex flex-wrap justify-center gap-y-1">
            {legal.map(([href, label], index) => (
              <li key={href} className={index > 0 ? 'border-l border-ink/20' : undefined}>
                <Link className="inline-flex min-h-11 items-center px-3 leading-tight no-underline hover:text-ink" href={href}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-3">
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
          <a
            className="mt-1 inline-flex min-h-11 items-center gap-2 no-underline hover:text-ink"
            href="https://victorxai.com/contact/"
            target="_blank"
            rel="noopener"
            aria-label="Powered by Victor XAI"
          >
            <span aria-hidden="true">Powered by</span>
            {/* A mask, so the logo takes the text colour in both themes. */}
            <span
              className="block h-[0.875rem] w-[5.9rem] bg-current [mask:url('/victor-xai-logo.png')_center/contain_no-repeat]"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}
