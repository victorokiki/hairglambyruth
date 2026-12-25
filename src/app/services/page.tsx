import { site } from '@/data/site';
import type { ReactNode } from 'react';
import Photo from '@/components/Photo';
import PriceList from '@/components/PriceList';
import PriceMatrix from '@/components/PriceMatrix';
import StyleNote from '@/components/StyleNote';
import { photos } from '@/data/photos';
import { salon } from '@/data/salon';
import {
  addOns,
  braids,
  cornrows,
  curlNotes,
  curls,
  extras,
  lengths,
  locs,
  moreStyles,
  naturalMen,
  naturalWomen,
  shown,
  shownTable,
} from '@/data/services';
import { pageMeta } from '@/lib/metadata';
import { loadPrices } from '@/lib/prices';
import { RevealHeading } from '@/components/Reveal';

export const metadata = pageMeta(
  `Services and prices | ${site.name}, ${site.city}`,
  salon.search.services,
  '/services/',
);

// Built each time the page is made, from what Ruth hasn't hidden. A row with nothing left isn't shown.
const filled = <T extends { prices: object }>(rows: T[]) => rows.filter((row) => Object.keys(row.prices).length > 0);
const braidRows = () => filled(lengths.map(({ inches, label }) => ({ label: `${inches}″`, note: label, prices: shownTable(braids[inches]) })));
const cornrowRows = () => filled(lengths.map(({ inches, label }) => ({ label: `${inches}″`, note: label, prices: shownTable(cornrows[inches]) })));
const curlRows = () => filled(curls.map((style) => ({ label: style.name, prices: shownTable(style.prices) })));

// A part of the list with nothing in it isn't shown, or linked to.
const jumpTo = () => [
  { href: '#braids', label: 'Braids and twists', show: braidRows().length > 0 },
  { href: '#cornrows', label: 'Cornrows', show: cornrowRows().length > 0 },
  { href: '#curls', label: 'Curls', show: curlRows().length > 0 || shown(moreStyles).length > 0 },
  { href: '#natural', label: 'Natural hair and locs', show: shown([...naturalWomen, ...naturalMen, ...locs]).length > 0 },
  { href: '#extras', label: 'Extras and add-ons', show: shown([...extras, ...addOns]).length > 0 },
];

const sidePhoto = 'photo mt-6 aspect-[4/5] lg:max-w-[30rem]';
const sidePhotoSizes = '(min-width: 60rem) 30rem, 100vw';

function Block({
  id,
  title,
  side,
  children,
}: {
  id: string;
  title: string;
  side?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="pb-(--section)">
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-[clamp(2rem,6vw,6rem)]">
        <div>
          <RevealHeading>{title}</RevealHeading>
          {side}
        </div>
        <div className={`glass glass-dim glass-pad min-w-0 max-[23.5rem]:!px-3 ${side ? 'max-lg:-mt-24 max-lg:mx-1' : ''}`}>{children}</div>
      </div>
    </section>
  );
}

function SubHead({ children }: { children: ReactNode }) {
  return <h3 className="mt-10 mb-2 first:mt-0" data-reveal="fade">{children}</h3>;
}

export default async function Services() {
  await loadPrices();
  const jump = jumpTo().filter((item) => item.show);
  const has = (href: string) => jump.some((item) => item.href === href);
  return (
    <>
      <div className="pt-[clamp(1rem,3vw,2.5rem)] pb-(--section)">
        <div className="wrap">
          <RevealHeading as="h1" now>Services and prices</RevealHeading>
          <p className="lede mt-5" data-reveal-now="fade">
            Prices are in Canadian dollars and may change.
          </p>
          <nav className="mt-8 flex flex-wrap gap-2" aria-label="Services on this page">
            {jump.map((item) => (
              <a
                key={item.href}
                className="glass inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-medium no-underline hover:text-gold"
                href={item.href}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      {has('#braids') && <Block
        id="braids"
        title="Braids and twists"
        side={<Photo className={sidePhoto} photo={photos.boxBraids} sizes={sidePhotoSizes} />}
      >
        <PriceMatrix
          caption="Braids and twists prices by length and size"
          rowHeader="Length"
          rows={braidRows()}
          columns={['Small', 'Medium', 'Large', 'XX-small']}
        />
      </Block>}

      {has('#cornrows') && <Block id="cornrows" title="Cornrows">
        <PriceMatrix
          caption="Cornrows prices by length and size"
          rowHeader="Length"
          rows={cornrowRows()}
          columns={['Small', 'Medium', 'Large']}
        />
      </Block>}

      {has('#curls') && <Block
        id="curls"
        title="Curls and more styles"
        side={<Photo className={sidePhoto} photo={photos.twistUpdo} sizes={sidePhotoSizes} />}
      >
        {curlRows().length > 0 && <PriceMatrix
          caption="Curl styles prices by size"
          rowHeader="Style"
          rows={curlRows()}
          columns={['Small', 'Medium', 'Large']}
        />}
        <div className="mt-5 grid gap-4 text-[0.875rem] leading-[1.4]">
          {curls.map((style) => {
            const groups = curlNotes({ ...style, prices: shownTable(style.prices) });
            if (groups.length === 0) return null;
            return (
              <div key={style.name}>
                <h3 className="text-[0.9375rem] font-semibold">{style.name}</h3>
                {groups.map(({ sizes, note }) => (
                  <div key={sizes.join()} className="mt-1">
                    {groups.length > 1 && <p className="font-medium">{sizes.join(' and ')}</p>}
                    <StyleNote note={note} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        {shown(moreStyles).length > 0 && (
          <>
            <SubHead>More styles</SubHead>
            <PriceList items={shown(moreStyles)} />
          </>
        )}
      </Block>}

      {has('#natural') && <Block
        id="natural"
        title="Natural hair and locs"
        side={<Photo className={sidePhoto} photo={photos.man} sizes={sidePhotoSizes} />}
      >
        {[
          ['Women', naturalWomen],
          ['Men', naturalMen],
          ['Locs', locs],
        ].map(([title, items]) =>
          shown(items as typeof locs).length > 0 ? (
            <div key={title as string}>
              <SubHead>{title as string}</SubHead>
              <PriceList items={shown(items as typeof locs)} />
            </div>
          ) : null,
        )}
      </Block>}

      {has('#extras') && <Block id="extras" title="Extras and add-ons">
        {shown(extras).length > 0 && <>
        <SubHead>On their own, or added to any style</SubHead>
        <PriceList items={shown(extras)} />
        </>}
        <SubHead>Add when you book</SubHead>
        <ul>
          {shown(addOns).filter((item) => !extras.some((extra) => extra.name === item.name)).map((item) => (
            <li
              key={item.name}
              className="flex justify-between gap-4 border-b border-ink/18 py-[0.6rem] font-semibold"
            >
              <span>{item.name}</span>
              <span className="text-[1.0625rem] font-semibold">+${item.price}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4">Add-ons depend on the style.</p>
      </Block>}
    </>
  );
}
