'use client';

import { applyCatalog, type Catalog } from '@/data/services';

// Puts Ruth's prices, hidden styles and added styles into the browser's copy of the price list. It must
// come before anything on the page that shows prices, such as Build your look or the cart.
export default function PriceSync({ prices }: { prices: Catalog }) {
  applyCatalog(prices);
  return null;
}
