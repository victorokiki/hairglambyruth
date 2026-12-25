'use client';

import { CalendarCheck, X } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useCartUndo } from '@/components/CartUndo';
import { addStyle, removeStyle, useCart } from '@/lib/cart';
import { RevealHeading } from '@/components/Reveal';
import StyleNote from '@/components/StyleNote';
import {
  braids,
  cornrows,
  curls,
  depositCents,
  extras,
  findBookable,
  formatCents,
  groupDescriptions,
  lengths,
  locs,
  MAX_STYLES,
  moreStyles,
  naturalMen,
  naturalWomen,
  CUSTOM_ID_START,
  shown,
  shownTable,
  sizes,
  type Inches,
  type ListItem,
  type Priced,
  type Size,
} from '@/data/services';

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'braids', label: 'Braids or twists' },
  { id: 'cornrows', label: 'Cornrows' },
  { id: 'curls', label: 'Curls' },
  { id: 'more', label: groupDescriptions.more },
  { id: 'locs', label: 'Locs' },
  { id: 'natural', label: 'Natural hair' },
  { id: 'extras', label: 'Take-out and blow dry' },
];

type Category = 'braids' | 'cornrows' | 'curls' | 'more' | 'locs' | 'natural' | 'extras';

function Option({
  name,
  checked,
  onSelect,
  children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label className="seg-option">
      <input type="radio" name={name} checked={checked} onChange={onSelect} />
      <span>{children}</span>
    </label>
  );
}

function Group({ legend, wrap, children }: { legend: string; wrap?: boolean; children: ReactNode }) {
  return (
    <fieldset className="mt-[1.375rem]">
      <legend className="mb-2 text-[0.906rem] font-normal text-soft">{legend}</legend>
      <div className={wrap ? 'seg seg-wrap' : 'seg'}>{children}</div>
    </fieldset>
  );
}

function Items({
  legend,
  name,
  items,
  value,
  onSelect,
}: {
  legend: string;
  name: string;
  items: ListItem[];
  value: number;
  onSelect: (id: number) => void;
}) {
  return (
    <Group legend={legend} wrap>
      {items.map((item) => (
        <Option key={item.id} name={name} checked={item.id === value} onSelect={() => onSelect(item.id)}>
          {item.name}
        </Option>
      ))}
    </Group>
  );
}

export default function BraidPicker({ flush = false }: { flush?: boolean }) {
  const cart = useCart();
  const undo = useCartUndo();
  const [pickedCategory, setCategory] = useState<Category>('braids');
  const [pickedLength, setLength] = useState<Inches>(18);
  const [size, setSize] = useState<Size>('Medium');
  const [curlName, setCurlName] = useState(curls[0]?.name);
  const [moreId, setMoreId] = useState(moreStyles[0]?.id);
  const [forMen, setForMen] = useState(false);
  const [naturalName, setNaturalName] = useState(naturalWomen[0]?.name);
  const [extraId, setExtraId] = useState(extras[0]?.id);

  // Only what Ruth hasn't hidden. A choice that's been hidden falls back to the first one left,
  // and a category with nothing left isn't offered at all.
  const more = shown(moreStyles);
  const locsShown = shown(locs);
  const women = shown(naturalWomen);
  const men = shown(naturalMen);
  const extrasShown = shown(extras);
  const curlsShown = curls.filter((style) => Object.keys(shownTable(style.prices)).length > 0);
  const lengthsFor = (prices: typeof braids | typeof cornrows) =>
    lengths.filter(({ inches }) => Object.keys(shownTable(prices[inches])).length > 0);
  const available: Record<Category, boolean> = {
    braids: lengthsFor(braids).length > 0,
    cornrows: lengthsFor(cornrows).length > 0,
    curls: curlsShown.length > 0,
    more: more.length > 0,
    locs: locsShown.length > 0,
    natural: women.length + men.length > 0,
    extras: extrasShown.length > 0,
  };
  // The group's name only covers its three styles, so it widens once Ruth adds her own to it.
  const categories = CATEGORIES.filter((option) => available[option.id]).map((option) =>
    option.id === 'more' && more.some((style) => style.id >= CUSTOM_ID_START) ? { ...option, label: 'More styles' } : option,
  );
  const category: Category = categories.some((option) => option.id === pickedCategory) ? pickedCategory : (categories[0]?.id ?? 'braids');
  const lengthOptions = category === 'braids' ? lengthsFor(braids) : category === 'cornrows' ? lengthsFor(cornrows) : lengths;
  const length: Inches = lengthOptions.some(({ inches }) => inches === pickedLength) ? pickedLength : (lengthOptions[0]?.inches ?? 18);

  const curl = curlsShown.find((style) => style.name === curlName) ?? curlsShown[0] ?? curls[0];
  const showMen = forMen ? men.length > 0 : women.length === 0;
  const naturalList = showMen ? men : women;
  const natural = naturalList.find((item) => item.name === naturalName) ?? naturalList[0] ?? naturalWomen[0];

  // Only the sizes this style comes in. If the chosen size isn't one of them, the nearest one is used.
  const table: Partial<Record<Size, Priced>> | null =
    category === 'braids'
      ? shownTable(braids[length])
      : category === 'cornrows'
        ? shownTable(cornrows[length])
        : category === 'curls'
          ? shownTable(curl.prices)
          : null;
  const sizeOptions = table ? sizes.filter((option) => table[option]) : [];
  const chosenSize: Size = table && !table[size] ? (sizeOptions[0] ?? 'Small') : size;

  const item: Priced | undefined =
    table?.[chosenSize] ??
    (category === 'locs'
      ? (locsShown[0] ?? locs[0])
      : category === 'more'
        ? (more.find((option) => option.id === moreId) ?? more[0] ?? moreStyles[0])
        : category === 'natural'
          ? natural
          : (extrasShown.find((option) => option.id === extraId) ?? extrasShown[0] ?? extras[0]));
  // Nothing to book at all.
  if (categories.length === 0 || !item) return null;
  const deposit = depositCents(item.price);
  const itemId = String(item.id);
  const inCart = cart.styles.includes(itemId);
  const full = !inCart && cart.styles.length >= MAX_STYLES;
  const chosen = cart.styles.flatMap((id) => {
    const service = findBookable(id);
    return service ? [{ id, service }] : [];
  });
  const chosenTotal = chosen.reduce((sum, { service }) => sum + service.price, 0);

  return (
    <section className={flush ? '' : 'pt-(--section)'} id="price" aria-labelledby="picker-title">
      <div className="wrap">
        <form className="glass glass-dim quote-panel" onSubmit={(event) => event.preventDefault()}>
          <span className="look-ring" aria-hidden="true" />
          <div className="quote-head">
            <a className="look-badge" href="#book-style">
              <Icon icon={CalendarCheck} size="content" />
              Book from here
            </a>
            <RevealHeading id="picker-title">Build your look</RevealHeading>
            <p className="mt-2 text-soft" data-reveal="fade">
              Book up to {MAX_STYLES} styles in one visit.
            </p>
          </div>

          <div>
          <Group legend="Style" wrap>
            {categories.map((option) => (
              <Option key={option.id} name="category" checked={option.id === category} onSelect={() => setCategory(option.id)}>
                {option.label}
              </Option>
            ))}
          </Group>

          {category === 'curls' && (
            <Group legend="Curl style">
              {curlsShown.map((style) => (
                <Option key={style.name} name="curl" checked={style.name === curl.name} onSelect={() => setCurlName(style.name)}>
                  {style.name}
                </Option>
              ))}
            </Group>
          )}

          {(category === 'braids' || category === 'cornrows') && (
            <Group legend="Length">
              {lengthOptions.map(({ inches, label }) => (
                <Option key={inches} name="length" checked={inches === length} onSelect={() => setLength(inches)}>
                  {label.replace(' length', '')} <small>{inches}″</small>
                </Option>
              ))}
            </Group>
          )}

          {table && (
            <Group legend={category === 'curls' ? 'Size' : 'Braid size'}>
              {sizeOptions.map((option) => (
                <Option key={option} name="size" checked={option === chosenSize} onSelect={() => setSize(option)}>
                  {/* A non-breaking hyphen keeps "XX-small" on one line. */}
                  {table[option]?.label ?? option.replace('-', '‑')}
                </Option>
              ))}
            </Group>
          )}

          {category === 'more' && <Items legend="Choose one" name="more" items={more} value={item.id} onSelect={setMoreId} />}

          {category === 'locs' && <Items legend="Choose one" name="locs" items={locsShown} value={item.id} onSelect={() => undefined} />}

          {category === 'natural' && (
            <>
              {women.length > 0 && men.length > 0 && (
                <Group legend="For">
                  <Option name="for" checked={!showMen} onSelect={() => setForMen(false)}>
                    Women
                  </Option>
                  <Option name="for" checked={showMen} onSelect={() => setForMen(true)}>
                    Men
                  </Option>
                </Group>
              )}
              <Group legend="Choose one" wrap>
                {naturalList.map((option) => (
                  <Option key={option.id} name="natural" checked={option.id === natural.id} onSelect={() => setNaturalName(option.name)}>
                    {option.name}
                  </Option>
                ))}
              </Group>
            </>
          )}

          {category === 'extras' && <Items legend="Choose one" name="extras" items={extrasShown} value={item.id} onSelect={setExtraId} />}

          {item.note && (
            <p className="mt-3 text-[0.875rem]">
              <StyleNote note={item.note} />
            </p>
          )}
          </div>

          <div className="quote-summary">
            <p className="text-[0.906rem] text-soft">Your look</p>
            <p className="mt-1 font-semibold first-letter:uppercase">{findBookable(itemId)?.label}</p>
            <div className="mt-4 flex items-end justify-between gap-5">
              <p className="text-[clamp(2.5rem,8vw,3.25rem)] leading-none font-semibold tracking-[-0.03em]" aria-live="polite">
                ${item.price}
                <span className="sr-only"> Canadian dollars</span>
              </p>
              <p className="text-right text-[0.906rem] leading-[1.45] text-soft">
                <b className="text-ink">{formatCents(deposit)}</b> deposit today
                <br />
                non-refundable
                <br />
                <b className="text-ink">{formatCents(item.price * 100 - deposit)}</b> at your appointment
              </p>
            </div>
            {/* The key replays the small pop each time the choice changes, so the eye lands here. */}
            <div key={item.id} id="book-style" className="scroll-mt-24">
              <p className="mt-5 text-center font-medium">Add it, then book.</p>
              {inCart ? (
                <button className="btn btn-outline btn-book mt-3 w-full" type="button" onClick={() => removeStyle(itemId)}>
                  Added. Remove from cart
                </button>
              ) : (
                <button className="btn btn-book mt-3 w-full disabled:cursor-not-allowed" type="button" disabled={full} onClick={() => addStyle(itemId)}>
                  {full ? `${MAX_STYLES} styles is the most for one visit` : 'Add to cart'}
                </button>
              )}
            </div>
            {undo.messageAt() && <div className="mt-4">{undo.messageAt()}</div>}
            {chosen.length > 0 && (
              <div className="mt-5 border-t border-ink/20 pt-4">
                <p className="font-semibold">In your cart</p>
                <ul className="mt-2 grid gap-1">
                  {chosen.map(({ id, service }) => (
                    <li key={id} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 first-letter:uppercase">{service.label}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        ${service.price}
                        <button
                          className="grid size-11 cursor-pointer place-items-center rounded-full hover:text-gold"
                          type="button"
                          aria-label={`Remove ${service.label} from cart`}
                          onClick={() => undo.remove(`Removed ${service.label}.`, () => removeStyle(id))}
                        >
                          <Icon icon={X} size="content" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
                <Link className="btn mt-3 w-full" href="/cart/" prefetch={false}>
                  Choose a time, ${chosenTotal} total
                </Link>
              </div>
            )}
            <p className="mt-4 text-center text-[0.875rem] text-soft">Prices in CAD. Add extras in your cart.</p>
          </div>
        </form>
      </div>
    </section>
  );
}
