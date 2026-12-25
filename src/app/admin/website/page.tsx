import { salon } from '@/data/salon';
import { requireAdmin } from '@/lib/session';
import Link from 'next/link';
import { deletePhoto, reorderPhoto, undoWebsiteAction, updatePageText } from '@/app/admin/website/actions';
import PhotoUpload from '@/components/admin/PhotoUpload';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import { field, fieldLabel } from '@/lib/forms';
import { fileName, getFreshGallery } from '@/lib/gallery';
import { getFreshSettings } from '@/lib/settings';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Website');

const messages: Record<string, { text: string; bad?: boolean }> = {
  'text-saved': { text: 'Saved. The home and About pages show it now.' },
  'text-missing': { text: 'The headline and both intros need some words.', bad: true },
  'photo-deleted': { text: 'Photo removed from the website.' },
  'photo-moved': { text: 'Photo moved.' },
  undone: { text: 'Undone.' },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const panel = 'glass glass-dim glass-pad grid gap-4';
const small = 'inline-flex min-h-11 cursor-pointer items-center underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40';

export default async function Website({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  // Ruth only. Her team gets "not found".
  await requireAdmin();
  const { message, undo } = await searchParams;
  const [settings, photos] = await Promise.all([getFreshSettings(), getFreshGallery()]);
  const notice = message ? messages[message] : undefined;
  const undoable = undo && (await canUndo(undo, 'admin')) ? undo : null;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Website</h1>
        <p className="text-soft">
          <Link href="/" target="_blank" rel="noopener">
            See the website
          </Link>
        </p>
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoWebsiteAction.bind(null, undoable) : undefined} />}

      <form key={JSON.stringify([settings.homeHeadline, settings.homeIntro, settings.aboutIntro, settings.aboutStory])} className={panel} action={updatePageText}>
        <h2 className="admin-h2">Page text</h2>
        <label className={fieldLabel}>
          Home page headline
          <input className={field} name="homeHeadline" defaultValue={settings.homeHeadline} maxLength={80} placeholder={salon.text.homeHeadline} required />
          <span className="text-sm text-soft">Keep it short and include your city, for Google.</span>
        </label>
        <label className={fieldLabel}>
          Home page intro
          <textarea className={field} name="homeIntro" rows={2} defaultValue={settings.homeIntro} maxLength={200} placeholder={salon.text.homeIntro} required />
        </label>
        <label className={fieldLabel}>
          About page intro
          <textarea className={field} name="aboutIntro" rows={3} defaultValue={settings.aboutIntro} maxLength={300} placeholder="What you do, in a sentence or two" required />
        </label>
        <label className={fieldLabel}>
          Your story (About page)
          <textarea
            className={field}
            name="aboutStory"
            rows={7}
            defaultValue={settings.aboutStory}
            maxLength={3000}
            placeholder="How you started, what you love doing, anything clients should know"
          />
          <span className="text-sm text-soft">Leave a blank line between paragraphs.</span>
        </label>
        <p>
          <button className="btn" type="submit">
            Save text
          </button>
        </p>
      </form>

      <section className={panel} aria-labelledby="gallery-title">
        <div>
          <h2 id="gallery-title" className="admin-h2">
            Photos for “A few looks”
          </h2>
        </div>
        <PhotoUpload />
        {photos.length > 0 && (
          <ul className="grid grid-cols-2 gap-4 border-t border-ink/18 pt-4 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <li key={photo.id} className="grid content-start gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="aspect-[3/4] w-full rounded-xl object-cover" src={`/api/gallery/${fileName(photo.id, 800)}`} alt={photo.caption} loading="lazy" />
                <p className="font-medium">{photo.caption}</p>
                <div className="flex flex-wrap items-center gap-x-3">
                  <form action={reorderPhoto.bind(null, photo.id, -1)}>
                    <button className={small} type="submit" disabled={index === 0} aria-label={`Move ${photo.caption} earlier`}>
                      Earlier
                    </button>
                  </form>
                  <form action={reorderPhoto.bind(null, photo.id, 1)}>
                    <button className={small} type="submit" disabled={index === photos.length - 1} aria-label={`Move ${photo.caption} later`}>
                      Later
                    </button>
                  </form>
                  <form action={deletePhoto.bind(null, photo.id)}>
                    <button className={`${small} font-medium text-alert`} type="submit" aria-label={`Remove ${photo.caption}`}>
                      Remove
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
