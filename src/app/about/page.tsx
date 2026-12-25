import { site } from '@/data/site';
import Link from 'next/link';
import Photo from '@/components/Photo';
import { photos } from '@/data/photos';
import { salon } from '@/data/salon';
import { pageMeta } from '@/lib/metadata';
import { RevealHeading } from '@/components/Reveal';
import { getSettings } from '@/lib/settings';

export const metadata = pageMeta(
  `About | ${site.name}, ${site.city}`,
  salon.search.about,
  '/about/',
);

export default async function About() {
  const settings = await getSettings();
  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <div className="wrap lap">
        <div className="lap-photo">
          <Photo className="photo" photo={photos.fullLength} sizes="(min-width: 60rem) 56vw, 100vw" eager />
        </div>
        <div className="glass glass-dim lap-panel flex flex-col items-start gap-6">
          <RevealHeading as="h1" now className="text-[clamp(1.875rem,4.5vw,2.75rem)]">{`About ${site.name}`}</RevealHeading>
          <p className="lede" data-reveal-now="fade">
            {settings.aboutIntro}
          </p>
          {/* Ruth writes her own story on her Website page. Blank lines start a new paragraph. */}
          {settings.aboutStory
            .split(/\n\s*\n/)
            .filter((paragraph) => paragraph.trim())
            .map((paragraph, index) => (
              <p key={index} data-reveal="fade" className="whitespace-pre-line">
                {paragraph.trim()}
              </p>
            ))}
          <div className="flex flex-wrap gap-3">
            <Link className="btn" href="/services/">
              See services and prices
            </Link>
            <Link className="btn btn-outline" href="/appointments/">
              Book now
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
