'use client';

import { useEffect } from 'react';
import { clearCart } from '@/lib/cart';

// Shown only once Stripe has taken the payment, so a paid cart can't be paid twice.
export default function ClearCart() {
  useEffect(() => clearCart(), []);
  return null;
}
