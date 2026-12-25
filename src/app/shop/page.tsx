import { requireFeature } from '@/lib/session';
import ProductList from '@/components/ProductList';
import { RevealHeading } from '@/components/Reveal';
import { hasSamples, products } from '@/data/products';
import { site } from '@/data/site';
import { pageMeta } from '@/lib/metadata';

export const metadata = pageMeta(
  `Shop | ${site.name}, ${site.city}`,
  `Shop hair products from ${site.name} in ${site.place}, and pay for them with your appointment deposit.`,
  '/shop/',
);

export default async function Shop() {
  await requireFeature('shop');
  return (
    <section className="pt-[clamp(1rem,3vw,2.5rem)]">
      <div className="wrap max-w-[46rem]">
        <RevealHeading as="h1" now>
          Shop
        </RevealHeading>
        <p className="lede mt-3" data-reveal-now="fade">
          Pick up your order at your appointment, or message {site.owner} to arrange a time. Prices are in Canadian dollars.
        </p>
        {hasSamples && (
          <p role="note" className="glass glass-dim mt-5 px-5 py-4 font-medium">
            These are sample products with placeholder prices. They only appear in this preview.
          </p>
        )}
        {products.length > 0 ? (
          <ProductList products={products} />
        ) : (
          <p className="glass glass-dim glass-pad mt-6">
            Products are coming soon. Message {site.owner} on <a href={site.instagram}>Instagram</a> to ask what&rsquo;s available.
          </p>
        )}
      </div>
    </section>
  );
}
