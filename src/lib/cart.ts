'use client';

import { useSyncExternalStore } from 'react';
import { MAX_QUANTITY } from '@/data/products';
import { MAX_STYLES } from '@/data/services';

// The cart lives in this browser until checkout. It holds choices only: the server works out every
// price again, and a time isn't held until the client checks out.
// Every style in the cart is done at one visit, at one time.

export type CartProduct = { id: string; quantity: number };
export type Cart = { styles: string[]; addOns: string[]; start: string | null; products: CartProduct[] };

const KEY = 'hairglam-cart-v2';
const EMPTY: Cart = { styles: [], addOns: [], start: null, products: [] };
const listeners = new Set<() => void>();
let cache: Cart | null = null;

function read(): Cart {
  if (cache) return cache;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    cache =
      saved && Array.isArray(saved.styles) && Array.isArray(saved.addOns) && Array.isArray(saved.products)
        ? { ...EMPTY, ...saved }
        : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache as Cart;
}

function write(cart: Cart) {
  cache = cart;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cart));
  } catch {
    // Private browsing can block storage. The cart still works until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  const fromAnotherTab = (event: StorageEvent) => {
    if (event.key === KEY) {
      cache = null;
      listener();
    }
  };
  listeners.add(listener);
  window.addEventListener('storage', fromAnotherTab);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', fromAnotherTab);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);

const noSubscribe = () => () => undefined;
// False during the first render, because the server can't see this browser's cart.
export const useCartReady = () => useSyncExternalStore(noSubscribe, () => true, () => false);

export const cartCount = (cart: Cart) => cart.styles.length + cart.products.reduce((count, item) => count + item.quantity, 0);

export function addStyle(id: string) {
  const cart = read();
  if (cart.styles.includes(id) || cart.styles.length >= MAX_STYLES) return;
  write({ ...cart, styles: [...cart.styles, id] });
}

export function removeStyle(id: string) {
  const cart = read();
  const styles = cart.styles.filter((style) => style !== id);
  // With no styles left there's no visit, so its extras and time go too.
  write(styles.length ? { ...cart, styles } : { ...cart, styles, addOns: [], start: null });
}

export function toggleAddOn(name: string) {
  const cart = read();
  write({ ...cart, addOns: cart.addOns.includes(name) ? cart.addOns.filter((item) => item !== name) : [...cart.addOns, name] });
}

export const setStart = (start: string | null) => write({ ...read(), start });

export function setProductQuantity(id: string, quantity: number) {
  const cart = read();
  const others = cart.products.filter((item) => item.id !== id);
  if (quantity < 1) return write({ ...cart, products: others });
  const line = { id, quantity: Math.min(quantity, MAX_QUANTITY) };
  const exists = others.length !== cart.products.length;
  write({ ...cart, products: exists ? cart.products.map((item) => (item.id === id ? line : item)) : [...cart.products, line] });
}

export const productQuantity = (cart: Cart, id: string) => cart.products.find((item) => item.id === id)?.quantity ?? 0;

export const clearCart = () => write(EMPTY);

// For Undo: the whole cart as it is now, and a way to put it back exactly, extras and time included.
export const snapshotCart = () => read();
export const restoreCart = (cart: Cart) => write(cart);
