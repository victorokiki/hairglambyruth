// Everything that makes this copy of the site one particular salon: its name, owner, city, wording, services,
// prices and products. It all comes from salon.json in the salon folder, so every salon runs the same code.
//
// The server reads the file once, when it starts, so restart the app after changing it. Browsers get a copy on
// the page itself (data-salon on <html>), so NEVER put a password or key in salon.json: anyone can read it.

export type SalonPrice = { id: number; price: number; label?: string; note?: string[] };
export type SalonStyle = SalonPrice & { name: string };
type SizeName = 'Large' | 'Medium' | 'Small' | 'XX-small';
type LengthTable = Partial<Record<'12' | '18' | '30', Partial<Record<SizeName, SalonPrice>>>>;

// Colours that can be changed, named as in globals.css. Anything left out keeps the standard look.
export const COLOUR_NAMES = ['ink', 'soft', 'gold', 'page', 'page-glow', 'btn', 'btn-ink', 'btn-hover'] as const;
type Colours = Partial<Record<(typeof COLOUR_NAMES)[number], string>>;

export type Salon = {
  name: string;
  // The person clients deal with, by first name.
  owner: string;
  url: string;
  city: string;
  region: string;
  regionCode: string;
  country: string;
  timeZone: string;
  phone: string;
  email: string;
  instagram: string;
  tiktok: string;
  // text is what clients read. The rest tells Google the same thing.
  hours: { text: string; days: string[]; opens: string; closes: string };
  depositPercent: number;
  colours?: { light?: Colours; dark?: Colours };
  text: { homeHeadline: string; homeIntro: string; aboutIntro: string; aboutStory: string; reasons: string[] };
  // What Google shows under each link.
  search: { homeTitle: string; home: string; services: string; about: string; other: string; account: string };
  reviews: { quote: string; name: string }[];
  // Any list can be left empty, and its part of the site isn't shown.
  // Every id must be different, below 900000000, and never reused: bookings point to them.
  services: {
    braids: LengthTable;
    cornrows: LengthTable;
    curls: { name: string; prices: Partial<Record<SizeName, SalonPrice>> }[];
    moreStyles: SalonStyle[];
    naturalWomen: SalonStyle[];
    naturalMen: SalonStyle[];
    locs: SalonStyle[];
    extras: SalonStyle[];
    // level: 0 suits any style, 1 also needs cornrows or twists, 2 needs extensions.
    // An add-on with no price is one of the extras above, and takes its price from there.
    addOns: { name: string; price?: number; level: 0 | 1 | 2 }[];
    descriptions: { curls: string; more: string; natural: string; locs: string };
  };
  // sample: a placeholder, never sold on the live site.
  products: { id: string; name: string; description: string; price: number; sample?: boolean }[];
};

const NEEDED = ['name', 'owner', 'url', 'city', 'region', 'regionCode', 'country', 'timeZone', 'hours', 'depositPercent', 'text', 'search', 'services', 'products'] as const;

// Where this salon's files are. Set SALON_DIR to keep them outside the site's own files.
export const salonDir = () => process.env.SALON_DIR || `${process.cwd()}/salon`;

// Stops with a clear message instead of ever showing one salon's details on another's website.
function fromDisk(): Salon {
  const file = `${salonDir()}/salon.json`;
  let salon: Salon;
  try {
    // Not a normal import, because the browser's copy of this file can't have one.
    salon = JSON.parse(process.getBuiltinModule('node:fs').readFileSync(/* turbopackIgnore: true */ file, 'utf8'));
  } catch (error) {
    throw new Error(`The salon's details couldn't be read from ${file}: ${(error as Error).message}`);
  }
  const missing = NEEDED.filter((key) => salon[key] === undefined || salon[key] === '');
  if (missing.length > 0) throw new Error(`${file} is missing: ${missing.join(', ')}`);
  return salon;
}

export const salon: Salon =
  typeof window === 'undefined' ? fromDisk() : (JSON.parse(document.documentElement.dataset.salon!) as Salon);

// The browser's copy. Made now, before the owner's own price changes are put over the lists above.
export const salonForBrowser = JSON.stringify(salon);
