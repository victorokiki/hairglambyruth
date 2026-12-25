import { requireAdmin } from '@/lib/session';
import Link from 'next/link';
import { addStyle, deleteStyle, undoPrices, updatePrices } from '@/app/admin/services/actions';
import { privateMeta } from '@/components/auth/AuthPage';
import Notice from '@/components/Notice';
import { CUSTOM_GROUPS, priceCatalogue } from '@/data/services';
import { field, fieldLabel } from '@/lib/forms';
import { loadPrices } from '@/lib/prices';
import { canUndo } from '@/lib/undo';

export const metadata = privateMeta('Services and prices');

const messages: Record<string, { text: string; bad?: boolean }> = {
  saved: { text: 'Saved. The website, Build your look and checkout use it now.' },
  'style-added': { text: 'Style added. It’s on the website and can be booked now.' },
  'style-deleted': { text: 'Style deleted. It’s off the website.' },
  undone: { text: 'Undone.' },
  'bad-price': { text: 'Each price needs to be a whole number of dollars.', bad: true },
  'bad-style': { text: 'Give the style a name, a group and a price in whole dollars.', bad: true },
  'undo-expired': { text: 'That can’t be undone any more. Undo works once, within an hour.', bad: true },
};

const panel = 'glass glass-dim glass-pad';

export default async function ServicesAdmin({ searchParams }: { searchParams: Promise<{ message?: string; undo?: string }> }) {
  // Ruth only. Her team gets "not found".
  await requireAdmin();
  const { message, undo } = await searchParams;
  await loadPrices();
  const catalogue = priceCatalogue();
  const groups = [...new Set(catalogue.map((item) => item.group))];
  const notice = message ? messages[message] : undefined;
  const undoable = undo && (await canUndo(undo, 'admin')) ? undo : null;
  const changed = catalogue.filter((item) => !item.custom && item.price !== item.starting).length;
  const hiddenCount = catalogue.filter((item) => item.hidden).length;

  return (
    <div className="grid max-w-[48rem] grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere]">
      <div>
        <h1 className="admin-title">Services and prices</h1>
        <p className="text-soft">
          Untick Show to hide a style. Booked appointments keep their price.{' '}
          <Link href="/services/" target="_blank" rel="noopener">
            See prices
          </Link>
        </p>
      </div>

      {notice && <Notice text={notice.text} bad={notice.bad} undo={undoable ? undoPrices.bind(null, undoable) : undefined} />}

      <form className={`${panel} grid gap-4`} action={addStyle}>
        <h2 className="admin-h2">Add a style</h2>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <label className={fieldLabel}>
            Name
            <input className={field} name="name" maxLength={80} placeholder="Stitch braids" required />
          </label>
          <label className={fieldLabel}>
            Price ($)
            <input className={field} type="number" name="price" min={0} max={5000} step={1} inputMode="numeric" placeholder="150" required />
          </label>
        </div>
        <label className={fieldLabel}>
          Where it goes
          <select className={field} name="group" defaultValue="more">
            {Object.entries(CUSTOM_GROUPS).map(([key, group]) => (
              <option key={key} value={key}>
                {group.label}
              </option>
            ))}
          </select>
        </label>
        <label className={fieldLabel}>
          Note for clients (optional)
          <textarea className={field} name="note" rows={2} maxLength={500} placeholder="Recommended: 4 packs of extensions" />
        </label>
        <p>
          <button className="btn" type="submit">
            Add style
          </button>
        </p>
      </form>

      {/* Keyed by what's saved, so the boxes show it after a save or an undo. */}
      <form key={catalogue.map((item) => `${item.key}${item.price}${item.hidden}`).join()} className="grid gap-5" action={updatePrices}>
        <p className="text-sm text-soft">
          {changed === 0 ? 'All prices are the starting prices.' : `${changed} ${changed === 1 ? 'price differs' : 'prices differ'} from the starting prices.`}
          {hiddenCount > 0 && ` ${hiddenCount} hidden.`}
        </p>
        {groups.map((group) => (
          <fieldset key={group} className={panel}>
            <legend className="sr-only">{group}</legend>
            <h2 className="mb-2 admin-h2">{group}</h2>
            <ul className="divide-y divide-ink/18">
              {catalogue
                .filter((item) => item.group === group)
                .map((item) => (
                  <li key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2">
                    <label className={`min-w-0 ${item.hidden ? 'text-soft' : ''}`} htmlFor={`price-${item.key}`}>
                      {item.label}
                      <span className="mt-0.5 flex flex-wrap gap-1.5">
                        {item.hidden && <span className="text-sm font-medium">Hidden</span>}
                        {item.custom && <span className="text-sm text-soft">Yours</span>}
                        {!item.custom && item.price !== item.starting && <span className="text-sm text-soft">Started at ${item.starting}</span>}
                      </span>
                    </label>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span aria-hidden="true">$</span>
                      <input
                        id={`price-${item.key}`}
                        className={`${field} !w-[6.5rem] text-right tabular-nums`}
                        type="number"
                        name={`price:${item.key}`}
                        min={0}
                        max={5000}
                        step={1}
                        inputMode="numeric"
                        defaultValue={item.price}
                        required
                      />
                    </span>
                    <span className="col-span-2 flex flex-wrap items-center gap-x-5">
                      <label className="choice !min-h-9">
                        <input className="switch" type="checkbox" role="switch" name={`shown:${item.key}`} defaultChecked={!item.hidden} />
                        <span>Show</span>
                      </label>
                      {item.custom && (
                        <button
                          className="text-action text-action-danger"
                          type="submit"
                          formAction={deleteStyle.bind(null, Number(item.key))}
                          formNoValidate
                        >
                          Delete
                        </button>
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </fieldset>
        ))}
        <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4">
          <button className="btn shadow-lg" type="submit">
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}
