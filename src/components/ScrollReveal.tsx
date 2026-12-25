'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// Shows each [data-reveal] element the first time it scrolls into view, and never hides it again.
// The text is only hidden while <html data-motion> is set (see motionScript), so it stays
// readable without JavaScript.
export default function ScrollReveal() {
  const path = usePathname();

  useEffect(() => {
    document.documentElement.dataset.motionReady = '';

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // Text already above the screen, such as after a reload partway down, shows straight away.
          if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
            entry.target.setAttribute('data-shown', '');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    );

    document.querySelectorAll('[data-reveal]:not([data-shown])').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [path]);

  return null;
}

// Runs before the page paints. If the script above hasn't started within 3 seconds, such as on a
// failed download, the text is shown anyway.
export const motionScript = `(function(){var h=document.documentElement;h.setAttribute('data-motion','');setTimeout(function(){if(!('motionReady' in h.dataset))h.removeAttribute('data-motion')},3000)})()`;
