import { salon } from '@/data/salon';

// Shop products. Change them in salon/salon.json and the whole site updates.
// Checkout takes prices from here, never from the browser.

export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  // A placeholder, not a real product. Samples are never sold on the live site.
  sample?: boolean;
};

const allProducts: Product[] = salon.products;

export const products =
  process.env.NODE_ENV === 'production' ? allProducts.filter((product) => !product.sample) : allProducts;

export const hasSamples = products.some((product) => product.sample);

// Links to the shop only show while it has products, so nobody lands on an empty page.
export const shopOpen = products.length > 0;

export const findProduct = (id: unknown) => products.find((product) => product.id === id);

export const MAX_QUANTITY = 20;
