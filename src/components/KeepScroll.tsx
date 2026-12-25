'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

// Stops the page jumping back to the top when nothing on screen moved away.
// - A form that saves something (a switch, Mark completed, a note) and comes back to the same screen
//   returns to where you were, instead of the top.
// - A link marked data-keep-scroll (choosing a client beside the list) doesn't scroll at all.
//   data-keep-scroll="wide" only on a computer: on a phone that link opens a new screen, so it starts at the top.
// Anything that goes somewhere else still starts at the top, as it should.

const KEY = 'hairglam-keep-scroll';
const WIDE = '(min-width: 64rem)';

// The admin's Clients, the calendar and so on each count as one screen, whatever comes after.
const screenOf = (path: string) => path.split('/').filter(Boolean).slice(0, 2).join('/');

function remember() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ screen: screenOf(location.pathname), y: window.scrollY, at: Date.now() }));
  } catch {
    // Without storage the page just starts at the top, as before.
  }
}

export default function KeepScroll() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLFormElement;
      // Saving forms only. Search boxes and anything marked data-scroll-top go to the top as usual.
      const saves = form.method === 'post' || (form.getAttribute('action') ?? '').startsWith('javascript:');
      if (saves && !form.hasAttribute('data-scroll-top')) remember();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-keep-scroll]');
      if (!link) return;
      if (link.dataset.keepScroll === 'wide' && !window.matchMedia(WIDE).matches) return;
      event.preventDefault();
      router.push(link.getAttribute('href') ?? '/', { scroll: false });
    };
    document.addEventListener('submit', onSubmit, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('submit', onSubmit, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [router]);

  // After the screen updates, go back to where you were, if it's the same screen and only just saved.
  useEffect(() => {
    let saved: { screen: string; y: number; at: number } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
      sessionStorage.removeItem(KEY);
    } catch {
      return;
    }
    if (!saved || saved.screen !== screenOf(pathname) || Date.now() - saved.at > 15_000) return;
    const y = saved.y;
    // After Next.js has done its own scrolling.
    const frame = requestAnimationFrame(() => setTimeout(() => window.scrollTo({ top: y, behavior: 'instant' }), 0));
    return () => cancelAnimationFrame(frame);
  }, [pathname, search]);

  return null;
}
