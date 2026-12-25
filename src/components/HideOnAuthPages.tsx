'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

const authPages = ['/login', '/signup', '/forgot-password', '/reset-password'];

/** Leaves its contents out on the login, sign-up and password pages, which stay focused on the form. */
export default function HideOnAuthPages({ children }: { children: ReactNode }) {
  const path = usePathname();
  return authPages.some((page) => path === page || path.startsWith(`${page}/`)) ? null : children;
}
