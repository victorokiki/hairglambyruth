import { salon, type Salon } from '@/data/salon';

// Prices. The starting prices are in salon/salon.json. Ruth can change any of them in her admin, under Services
// and prices, and her changes are applied over these by applyCatalog below.

// `note` is Ruth's own wording for this exact style and size, one entry per line.
// `label` replaces the size name where she words it differently.
// `hidden` is set from Ruth's admin: a hidden style isn't shown or bookable.
export type Priced = { id: number; price: number; label?: string; note?: string[]; hidden?: boolean };
export type Size = 'Large' | 'Medium' | 'Small' | 'XX-small';
export type Inches = 12 | 18 | 30;

export const lengths: { inches: Inches; label: string }[] = [
  { inches: 12, label: 'Shoulder length' },
  { inches: 18, label: 'Bra length' },
  { inches: 30, label: 'Butt length' },
];

export const sizes: Size[] = ['Small', 'Medium', 'Large', 'XX-small'];

// A length with nothing in it stays as an empty row, so the pages can skip it.
const byLength = (table: Salon['services']['braids']): Record<Inches, Partial<Record<Size, Priced>>> => ({
  12: table['12'] ?? {},
  18: table['18'] ?? {},
  30: table['30'] ?? {},
});

export const braids = byLength(salon.services.braids);
export const cornrows = byLength(salon.services.cornrows);

export type Curl = { name: string; prices: Partial<Record<Size, Priced>> };

export const curls: Curl[] = salon.services.curls;

// A style's notes, with sizes that share the same note kept together, for lists that show every size.
export function curlNotes(style: Curl) {
  const groups: { sizes: string[]; note: string[] }[] = [];
  for (const size of sizes) {
    const item = style.prices[size];
    if (!item?.note) continue;
    const group = groups.find((entry) => entry.note.join('\n') === item.note!.join('\n'));
    if (group) group.sizes.push(size);
    else groups.push({ sizes: [size], note: item.note });
  }
  return groups;
}

export type ListItem = Priced & { name: string };

export const { moreStyles, naturalWomen, naturalMen, locs, extras }: Record<'moreStyles' | 'naturalWomen' | 'naturalMen' | 'locs' | 'extras', ListItem[]> =
  salon.services;

// What each group is, in a few words.
export const groupDescriptions = salon.services.descriptions;

// How much a style can take: 0 any style, 1 also cornrows and twists, 2 also extension braids and cornrows.
type Level = 0 | 1 | 2;

// Extras clients can add when they book. Everything ticked happens in the same appointment, at the same time.
// One with no price of its own is also sold by itself, and takes its price from the extras.
export const addOns: { name: string; price: number; level: Level; hidden?: boolean }[] = salon.services.addOns.map((item) => {
  const price = item.price ?? extras.find((extra) => extra.name === item.name)?.price;
  if (price === undefined) throw new Error(`salon.json: the add-on "${item.name}" has no price.`);
  return { name: item.name, price, level: item.level };
});

export type Bookable = { label: string; price: number; level: Level; note?: string[]; hidden?: boolean };

// Every style that can be booked, by its ID. The checkout takes prices from here,
// never from the browser, so a client can't change what they're charged.
const bookable: Record<string, Bookable> = {};

// Reads the price and whether it's hidden live, so Ruth's changes reach booking and checkout.
function register(item: Priced, label: string, level: Level = 0) {
  bookable[item.id] = {
    label,
    level,
    get note() {
      return item.note;
    },
    get price() {
      return item.price;
    },
    get hidden() {
      return item.hidden;
    },
  };
}

(() => {
  const add = register;
  for (const { inches } of lengths) {
    for (const [size, item] of Object.entries(braids[inches])) {
      add(item, `${inches}″ braids or twists, ${size.toLowerCase()}`, 2);
    }
    for (const [size, item] of Object.entries(cornrows[inches])) {
      if (item) add(item, `${inches}″ cornrows, ${size.toLowerCase()}`, 2);
    }
  }
  for (const style of curls) {
    for (const [size, item] of Object.entries(style.prices)) {
      if (item) add(item, `${style.name}, ${(item.label ?? size).toLowerCase()}`);
    }
  }
  for (const item of moreStyles) add(item, item.name);
  for (const item of naturalWomen) add(item, `Natural ${item.name.toLowerCase()}, women`, 1);
  for (const item of naturalMen) add(item, `Natural ${item.name.toLowerCase()}, men`, 1);
  for (const item of locs) add(item, item.name);
  for (const item of extras) add(item, item.name);
})();

// Takes a value from a URL or form, so it only accepts styles we list and Ruth hasn't hidden.
export const findBookable = (type: unknown): Bookable | undefined =>
  typeof type === 'string' && Object.hasOwn(bookable, type) && !bookable[type].hidden ? bookable[type] : undefined;

// The same, including hidden styles, for Ruth's own manual bookings.
export const findAnyBookable = (type: unknown): Bookable | undefined =>
  typeof type === 'string' && Object.hasOwn(bookable, type) ? bookable[type] : undefined;

// What clients can see: the items Ruth hasn't hidden.
export const shown = <T extends { hidden?: boolean }>(items: T[]) => items.filter((item) => !item.hidden);

export function shownTable<K extends string>(table: Partial<Record<K, Priced>>) {
  return Object.fromEntries(Object.entries(table).filter(([, item]) => item && !(item as Priced).hidden)) as Partial<Record<K, Priced>>;
}

// The most styles one visit can hold.
export const MAX_STYLES = 6;

// The extras a visit can take: whatever suits the most involved style in it.
// A style in the visit is never offered again as an extra.
export function addOnsForStyles(services: Bookable[]) {
  const level = Math.max(0, ...services.map((service) => service.level));
  return addOns.filter((item) => !item.hidden && item.level <= level && !services.some((service) => service.label === item.name));
}

export const DEPOSIT_RATE = salon.depositPercent / 100;

export const depositCents = (price: number) => Math.round(price * 100 * DEPOSIT_RATE);

// Works out a visit from its styles and the extras a client ticked. Only runs on what's listed
// here, so nothing from the browser can change the price.
export function priceVisit(services: Bookable[], names: string[]) {
  const chosen = addOnsForStyles(services).filter((item) => names.includes(item.name));
  const total = services.reduce((sum, service) => sum + service.price, 0) + chosen.reduce((sum, item) => sum + item.price, 0);
  return {
    addOns: chosen.map((item) => item.name),
    total,
    deposit: depositCents(total),
  };
}

export const formatCents = (cents: number) =>
  `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

// Money in Ruth's admin, always with cents, so figures in one list line up: $290.00 beside $101.15.
export const formatAmount = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Every bookable style with its price, for Ruth's manual booking form.
export const bookableList = () =>
  Object.entries(bookable).map(([id, item]) => ({ id, label: item.hidden ? `${item.label} (hidden)` : item.label, price: item.price }));


// ---- Ruth's own changes from her admin: prices, hidden styles and styles she adds.

// A style Ruth added. It joins one of the existing lists, so it shows and books like any other.
export type CustomStyle = { id: number; name: string; group: CustomGroup; price: number; note: string | null };
export const CUSTOM_GROUPS = {
  more: { label: 'More styles', list: moreStyles, level: 0 as Level },
  'natural-women': { label: 'Natural hair, women', list: naturalWomen, level: 1 as Level },
  'natural-men': { label: 'Natural hair, men', list: naturalMen, level: 1 as Level },
  locs: { label: 'Locs', list: locs, level: 0 as Level },
  extras: { label: 'Take-out and blow dry', list: extras, level: 0 as Level },
};
export type CustomGroup = keyof typeof CUSTOM_GROUPS;
// Ruth's styles get IDs from here up, well clear of the ones carried over from Acuity.
export const CUSTOM_ID_START = 900000000;

export type Catalog = { prices: Record<string, number>; hidden: string[]; custom: CustomStyle[] };

type PriceTarget = { key: string; group: string; label: string; item: Priced | (typeof addOns)[number]; custom?: boolean };

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const startingPrice = new Map<object, number>();

// Every price on the site, with a stable key: the style's ID, or the add-on's name.
function targets() {
  const list: PriceTarget[] = [];
  for (const { inches, label } of lengths) {
    for (const size of sizes) {
      const item = braids[inches][size];
      if (item) list.push({ key: String(item.id), group: 'Braids and twists', label: `${inches}″ ${label.toLowerCase()}, ${size}`, item });
    }
  }
  for (const { inches, label } of lengths) {
    for (const size of sizes) {
      const item = cornrows[inches][size];
      if (item) list.push({ key: String(item.id), group: 'Cornrows', label: `${inches}″ ${label.toLowerCase()}, ${size}`, item });
    }
  }
  for (const style of curls) {
    for (const size of sizes) {
      const item = style.prices[size];
      if (item) list.push({ key: String(item.id), group: 'Curls', label: `${style.name}, ${item.label ?? size}`, item });
    }
  }
  for (const { label: group, list: items } of Object.values(CUSTOM_GROUPS)) {
    for (const item of items) list.push({ key: String(item.id), group, label: capital(item.name), item, custom: item.id >= CUSTOM_ID_START });
  }
  for (const item of addOns) {
    // Blow dry and braid take-out are priced once, under Take-out and blow dry.
    if (!extras.some((extra) => extra.name === item.name)) list.push({ key: `addon:${item.name}`, group: 'Add-ons', label: item.name, item });
  }
  return list;
}

// Puts Ruth's changes over the starting prices. Safe to call again and again: it always starts over.
export function applyCatalog({ prices, hidden, custom }: Catalog) {
  // Her styles: take out the ones from last time, then add the current ones to their lists.
  for (const { list } of Object.values(CUSTOM_GROUPS)) {
    for (let index = list.length - 1; index >= 0; index -= 1) {
      if (list[index].id >= CUSTOM_ID_START) {
        delete bookable[list[index].id];
        list.splice(index, 1);
      }
    }
  }
  for (const style of custom) {
    const group = CUSTOM_GROUPS[style.group];
    if (!group) continue;
    const item: ListItem = { id: style.id, name: style.name, price: style.price, note: style.note ? style.note.split('\n').filter(Boolean) : undefined };
    group.list.push(item);
    startingPrice.set(item, style.price);
    register(item, style.group.startsWith('natural') ? `Natural ${item.name.toLowerCase()}, ${style.group === 'natural-men' ? 'men' : 'women'}` : item.name, group.level);
  }

  const hide = new Set(hidden);
  for (const target of targets()) {
    if (!startingPrice.has(target.item)) startingPrice.set(target.item, target.item.price);
    target.item.price = prices[target.key] ?? startingPrice.get(target.item)!;
    target.item.hidden = hide.has(target.key);
  }
  for (const item of addOns) {
    const extra = extras.find((entry) => entry.name === item.name);
    if (extra) {
      item.price = extra.price;
      item.hidden = extra.hidden;
    }
  }
}

// For Ruth's price page: every price, grouped, with its starting price and whether it's hidden.
export function priceCatalogue() {
  return targets().map((target) => ({
    key: target.key,
    group: target.group,
    label: target.label,
    price: target.item.price,
    starting: startingPrice.get(target.item) ?? target.item.price,
    hidden: Boolean(target.item.hidden),
    custom: Boolean(target.custom),
  }));
}
