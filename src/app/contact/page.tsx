import { site } from '@/data/site';
import ContactForm from '@/components/ContactForm';
import { RevealHeading } from '@/components/Reveal';
import { getSettings } from '@/lib/settings';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Contact | ${site.name}, ${site.city}`,
  `Questions about a style or an appointment? Send ${site.name} in ${site.place} a message.`,
  '/contact/',
);

export default async function Contact() {
  const settings = await getSettings();
  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <div className="wrap">
        <RevealHeading as="h1" now>
          Contact
        </RevealHeading>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <ContactForm />
          <div className="glass glass-dim glass-pad">
            <dl className="grid gap-5">
              <div>
                <dt className="font-semibold">Location</dt>
                <dd>{settings.area}</dd>
              </div>
              <div>
                <dt className="font-semibold">Hours</dt>
                <dd>{settings.hoursText}</dd>
              </div>
              {settings.phone && (
                <div>
                  <dt className="font-semibold">Phone</dt>
                  <dd>
                    <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a>
                  </dd>
                </div>
              )}
              {settings.email && (
                <div>
                  <dt className="font-semibold">Email</dt>
                  <dd className="[overflow-wrap:anywhere]">
                    <a href={`mailto:${settings.email}`}>{settings.email}</a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
