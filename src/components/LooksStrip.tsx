'use client';

import { site } from '@/data/site';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { Icon } from '@/components/icons';

import type { StaticImageData } from 'next/image';
import { useEffect, useRef, useState } from 'react';
import Photo from '@/components/Photo';

// A photo the site came with, or one Ruth uploaded in her admin.
type Look =
  | { photo: { src: StaticImageData; alt: string }; caption: string }
  | { upload: { id: string; width: number; height: number }; caption: string };

const ADVANCE_EVERY_MS = 3500;
const WAIT_AFTER_TOUCH_MS = 6000;
const SIZES = '(min-width: 60rem) 24rem, 72vw';

// A row of photos that glides to the next one every few seconds, then back to the start.
// It uses the browser's own scrolling, so swiping feels native and stays smooth on a phone.
// It never moves by itself for anyone who has asked their device to reduce motion.
export default function LooksStrip({ looks }: { looks: Look[] }) {
  const strip = useRef<HTMLUListElement>(null);
  const [canMove, setCanMove] = useState(false);
  const [playing, setPlaying] = useState(true);
  // Any touch, scroll or arrow tap pauses the automatic glide for a few seconds.
  const heldUntil = useRef(0);
  const hold = () => {
    heldUntil.current = Date.now() + WAIT_AFTER_TOUCH_MS;
  };

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setCanMove(!motion.matches);
    update();
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);

  // Moves one photo along, or back to the first when at the end.
  const step = (direction: 1 | -1) => {
    const element = strip.current;
    if (!element) return;
    const items = [...element.children] as HTMLElement[];
    const start = element.scrollLeft;
    const padding = parseFloat(getComputedStyle(element).scrollPaddingLeft) || 0;
    const atEnd = start + element.clientWidth >= element.scrollWidth - 4;
    let target: HTMLElement | undefined;
    if (direction === 1) target = atEnd ? items[0] : items.find((item) => item.offsetLeft - padding > start + 4);
    else target = [...items].reverse().find((item) => item.offsetLeft - padding < start - 4) ?? items.at(-1);
    if (target) element.scrollTo({ left: target.offsetLeft - padding - element.offsetLeft, behavior: 'smooth' });
  };

  useEffect(() => {
    const element = strip.current;
    if (!canMove || !playing || !element) return;

    let onScreen = false;
    let hovering = false;
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') hovering = true;
    };
    const leave = () => {
      hovering = false;
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.intersectionRatio > 0.5;
    }, { threshold: [0, 0.5, 1] });
    const timer = setInterval(() => {
      if (onScreen && !hovering && Date.now() > heldUntil.current && document.visibilityState === 'visible') step(1);
    }, ADVANCE_EVERY_MS);

    observer.observe(element);
    element.addEventListener('pointerdown', hold);
    element.addEventListener('touchstart', hold, { passive: true });
    element.addEventListener('wheel', hold, { passive: true });
    element.addEventListener('focusin', hold);
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      element.removeEventListener('pointerdown', hold);
      element.removeEventListener('touchstart', hold);
      element.removeEventListener('wheel', hold);
      element.removeEventListener('focusin', hold);
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
    };
  }, [canMove, playing]);

  const control = 'glass social-link cursor-pointer';

  return (
    <>
      <ul ref={strip} className="looks-strip" tabIndex={0} aria-label={`Photos of ${site.owner}'s work`}>
        {looks.map((look) => (
          <li key={'upload' in look ? look.upload.id : look.caption}>
            {'upload' in look ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="photo"
                src={`/api/gallery/${look.upload.id}-800.jpg`}
                srcSet={`/api/gallery/${look.upload.id}-800.jpg 800w, /api/gallery/${look.upload.id}-1600.jpg 1600w`}
                sizes={SIZES}
                width={look.upload.width}
                height={look.upload.height}
                alt={look.caption}
              />
            ) : (
              <Photo className="photo" photo={look.photo} sizes={SIZES} loadNow />
            )}
            <span className="glass chip">{look.caption}</span>
          </li>
        ))}
      </ul>
      <div className="wrap mt-5 flex items-center justify-end gap-2">
        <button className={control} type="button" aria-label="Previous photo" onClick={() => {
            hold();
            step(-1);
          }}>
          <Icon icon={ChevronLeft} size="content" />
        </button>
        <button className={control} type="button" aria-label="Next photo" onClick={() => {
            hold();
            step(1);
          }}>
          <Icon icon={ChevronRight} size="content" />
        </button>
        {canMove && (
          <button className={control} type="button" aria-label={playing ? 'Pause the photos' : 'Play the photos'} onClick={() => setPlaying((value) => !value)}>
            <Icon icon={playing ? Pause : Play} size="button" />
          </button>
        )}
      </div>
    </>
  );
}
