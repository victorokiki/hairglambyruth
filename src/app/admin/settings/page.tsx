import { site } from '@/data/site';
import Link from 'next/link';
import { undoSettings, updateSettings } from '@/app/admin/settings/actions';
import { ChangePassword, TwoStepLogin } from '@/components/admin/SecurityForms';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import PhoneInput from '@/components/PhoneInput';
import { field, fieldLabel } from '@/lib/forms';
import { requireAdmin } from '@/lib/session';
import { CHOICES, daysLabel, getFreshSettings } from '@/lib/settings';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Settings');

const messages: Record<string, { text: string; bad?: boolean }> = {
  saved: { text: 'Settings saved. The website and booking use them now.' },
  undone: { text: 'Undone. Your previous settings are back.' },
  'bad-email': { text: 'Check the email address.', bad: true },
  'bad-link': { text: 'Social links need to be full web addresses starting with https://', bad: true },
  'bad-rule': { text: 'Choose a value for each booking rule.', bad: true },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const hours = (value: number) => (value === 1 ? '1 hour' : `${value} hours`);
const panel = 'glass glass-dim glass-pad grid gap-4';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  const { message, undo } = await searchParams;
  const [settings, user] = await Promise.all([getFreshSettings(), requireAdmin()]);
  const notice = message ? messages[message] : undefined;
  const undoable = undo && (await canUndo(undo, 'admin')) ? undo : null;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Settings</h1>
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoSettings.bind(null, undoable) : undefined} />}

      {/* Keyed by the saved values, so the boxes show what's saved after a save or an undo. */}
      <form key={JSON.stringify(settings)} className="grid gap-5" action={updateSettings}>
        <section className={panel} aria-labelledby="details-title">
          <div>
            <h2 id="details-title" className="admin-h2">
              Business details
            </h2>
            <p className="text-sm text-soft">Leave a box empty to hide it.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={fieldLabel}>
              <span>Phone</span>
              <PhoneInput defaultValue={settings.phone} />
            </div>
            <label className={fieldLabel}>
              Email for clients
              <input className={field} type="email" name="email" defaultValue={settings.email} maxLength={255} placeholder={`hello@${new URL(site.url).hostname.replace(/^www\./, '')}`} />
            </label>
          </div>
          <label className={fieldLabel}>
            Area
            <input className={field} name="area" defaultValue={settings.area} maxLength={120} placeholder={site.area} />
            <span className="text-sm text-soft">Not your home address.</span>
          </label>
          <label className={fieldLabel}>
            Hours, in words
            <input className={field} name="hoursText" defaultValue={settings.hoursText} maxLength={120} placeholder="Monday to Saturday, 9am to 6pm" />
            <span className="text-sm text-soft">
              Bookable times come from <Link href="/admin/schedule/availability/">Hours and time off</Link>.
            </span>
          </label>
          <label className={fieldLabel}>Appointment address (confirmed clients only)
            <textarea className={field} name="appointmentAddress" defaultValue={settings.appointmentAddress} maxLength={300} rows={2} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={fieldLabel}>
              Instagram link
              <input className={field} type="url" name="instagram" defaultValue={settings.instagram} maxLength={200} placeholder="https://www.instagram.com/…" />
            </label>
            <label className={fieldLabel}>
              TikTok link
              <input className={field} type="url" name="tiktok" defaultValue={settings.tiktok} maxLength={200} placeholder="https://www.tiktok.com/@…" />
            </label>
          </div>
        </section>

        <section className={panel} aria-labelledby="rules-title">
          <div>
            <h2 id="rules-title" className="admin-h2">
              Booking rules
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={fieldLabel}>
              Shortest notice
              <select className={field} name="minNoticeHours" defaultValue={settings.minNoticeHours}>
                {CHOICES.minNoticeHours.map((value) => (
                  <option key={value} value={value}>
                    {hours(value)} before
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              Furthest ahead
              <select className={field} name="bookAheadDays" defaultValue={settings.bookAheadDays}>
                {CHOICES.bookAheadDays.map((value) => (
                  <option key={value} value={value}>
                    {value} days
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              Clients can ask to reschedule up to
              <select className={field} name="rescheduleCutoffDays" defaultValue={settings.rescheduleCutoffDays}>
                {CHOICES.rescheduleCutoffDays.map((value) => (
                  <option key={value} value={value}>
                    {daysLabel(value)} before
                  </option>
                ))}
              </select>
            </label>
            <label className={fieldLabel}>
              Times a booking can be moved
              <select className={field} name="maxReschedules" defaultValue={settings.maxReschedules}>
                {CHOICES.maxReschedules.map((value) => (
                  <option key={value} value={value}>
                    {value === 0 ? 'Never, clients contact me' : value === 1 ? 'Once' : `${value} times`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-sm text-soft">
            The deposit is {site.depositPercent}%. It’s set in your Terms and Refunds pages.
          </p>
        </section>

        <p>
          <button className="btn" type="submit">
            Save settings
          </button>
        </p>
      </form>

      <section className={panel} aria-labelledby="security-title">
        <div>
          <h2 id="security-title" className="admin-h2">
            Your login
          </h2>
          <p className="text-sm text-soft">Logged in as {user.email}.</p>
        </div>
        <ChangePassword />
        <div className="border-t border-ink/18 pt-4">
          <TwoStepLogin enabled={Boolean(user.twoFactorEnabled)} />
        </div>
      </section>
    </div>
  );
}
