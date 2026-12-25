'use client';

import Link from 'next/link';
import { MAX_QUANTITY, type Product } from '@/data/products';
import { productQuantity, setProductQuantity, useCart } from '@/lib/cart';

export function QuantityControl({ id, name, quantity }: { id: string; name: string; quantity: number }) {
  const step = 'grid size-11 cursor-pointer place-items-center rounded-full border border-ink/30 text-[1.25rem] leading-none hover:border-ink disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="flex items-center gap-2" role="group" aria-label={`Quantity of ${name}`}>
      <button className={step} type="button" aria-label={`Remove one ${name}`} onClick={() => setProductQuantity(id, quantity - 1)}>
        −
      </button>
      <span className="min-w-6 text-center font-semibold" aria-live="polite">
        {quantity}
      </span>
      <button
        className={step}
        type="button"
        aria-label={`Add one more ${name}`}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => setProductQuantity(id, quantity + 1)}
      >
        +
      </button>
    </div>
  );
}

export default function ProductList({ products }: { products: Product[] }) {
  const cart = useCart();
  const inCart = products.some((product) => productQuantity(cart, product.id) > 0);
  return (
    <>
      <ul className="glass glass-dim glass-pad mt-6 divide-y divide-ink/18 !py-2">
        {products.map((product) => {
          const quantity = productQuantity(cart, product.id);
          return (
            <li key={product.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-[12rem] flex-1">
                <h2 className="text-[1.125rem]">{product.name}</h2>
                <p className="mt-1 text-[0.9375rem] text-soft">{product.description}</p>
                <p className="mt-1 font-semibold">${product.price}</p>
              </div>
              {quantity > 0 ? (
                <QuantityControl id={product.id} name={product.name} quantity={quantity} />
              ) : (
                <button className="btn btn-outline" type="button" onClick={() => setProductQuantity(product.id, 1)}>
                  Add to cart
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {inCart && (
        <p className="mt-5">
          <Link className="btn" href="/cart/">
            View cart
          </Link>
        </p>
      )}
    </>
  );
}
