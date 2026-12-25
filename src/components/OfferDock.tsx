'use client';

import { Check, X } from 'lucide-react';
import { Icon } from '@/components/icons';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { SAVED_CODE_KEY, saveCode } from '@/components/CouponBox';

type Offer = { code: string; label: string; text: string; endsOn: string | null };

const DISMISS_KEY = 'hairglam-offer-dismissed';
const DISMISS_DAYS = 3;
// Pages where the offer would get in the way, or the cart already shows the code.
const HIDDEN_ON = ['/cart', '/login', '/signup', '/account', '/booking', '/admin', '/forgot-password', '/reset-password', '/terms', '/privacy', '/cookies', '/refunds'];

const endDate = (date: string) =>
  new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)).replace('.', '');

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

function dismissedFor(code: string) {
  try {
    const saved = JSON.parse(read(DISMISS_KEY) ?? 'null');
    return saved?.code === code && saved.until > Date.now();
  } catch {
    return false;
  }
}

// Ruth's sale, as a bar floating at the bottom of the screen, under the thumb. It waits until the
// visitor has scrolled past the first screen, then opens into a sheet with the code already applied.
export default function OfferDock({ shop }: { shop: boolean }) {
  const path = usePathname();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [applied, setApplied] = useState(false);
  const [shown, setShown] = useState(false);
  const [typing, setTyping] = useState(false);
  const [closed, setClosed] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);

  // Loaded after the page, so the site never waits on the database to show.
  useEffect(() => {
    // A code from an emailed link, such as /appointments/?code=LOYAL20, waits in the cart. The cart checks it.
    const emailed = new URLSearchParams(window.location.search).get('code');
    if (emailed && /^[A-Za-z0-9-]{3,20}$/.test(emailed)) saveCode(emailed.toUpperCase());
    let live = true;
    fetch('/api/offer/')
      .then((response) => response.json())
      .then((data: { offer: Offer | null }) => {
        if (!live || !data.offer) return;
        const offer = data.offer;
        // A link like hairglambyruth.com/?offer=CHRISTMAS15 in Ruth's Instagram bio applies the code on arrival.
        const fromLink = new URLSearchParams(window.location.search).get('offer');
        if (fromLink && fromLink.toUpperCase() === offer.code) saveCode(offer.code);
        setApplied(read(SAVED_CODE_KEY) === offer.code);
        setClosed(dismissedFor(offer.code));
        setOffer(offer);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // The home page shows the offer as a card under the hero, so the bar would repeat it there.
  const hiddenHere = path === '/' || HIDDEN_ON.some((prefix) => path.startsWith(prefix));

  // Appears once they've scrolled past most of the first screen, or after a moment on a short page.
  useEffect(() => {
    if (!offer || hiddenHere || closed) return;
    const threshold = path === '/' ? window.innerHeight * 0.6 : 120;
    const check = () => {
      if (window.scrollY > threshold) setShown(true);
    };
    const short = document.documentElement.scrollHeight - window.innerHeight < threshold + 40;
    const timer = short ? window.setTimeout(() => setShown(true), 1500) : undefined;
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => {
      window.removeEventListener('scroll', check);
      window.clearTimeout(timer);
    };
  }, [offer, path, hiddenHere, closed]);

  // Out of the way while the keyboard is up, so it never covers a form field.
  useEffect(() => {
    const isField = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('input, textarea, select');
    const focusIn = (event: FocusEvent) => isField(event.target) && setTyping(true);
    const focusOut = (event: FocusEvent) => isField(event.target) && setTyping(false);
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
    return () => {
      document.removeEventListener('focusin', focusIn);
      document.removeEventListener('focusout', focusOut);
    };
  }, []);

  // Leaves room at the bottom of the page, so the dock never sits over the footer's last links.
  const visible = Boolean(offer) && shown && !hiddenHere && !closed;
  useEffect(() => {
    document.documentElement.classList.toggle('has-offer-dock', visible);
    return () => document.documentElement.classList.remove('has-offer-dock');
  }, [visible]);

  if (!offer || hiddenHere || closed) return null;

  const until = offer.endsOn ? `until ${endDate(offer.endsOn)}` : 'for a limited time';

  const open = () => {
    saveCode(offer.code);
    setApplied(true);
    sheet.current?.showModal();
  };
  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify({ code: offer.code, until: Date.now() + DISMISS_DAYS * 86_400_000 }));
    } catch {
      // Storage can be blocked. It just hides for this visit then.
    }
    sheet.current?.close();
    setClosed(true);
  };

  return (
    <>
      <section className="offer-dock" data-shown={shown && !typing} aria-label="Special offer" aria-hidden={!shown || typing} inert={!shown || typing}>
        <button className="offer-dock-open" type="button" aria-haspopup="dialog" onClick={open}>
          <span className="offer-dock-amount">{offer.label}</span>
          <span className="offer-dock-text">
            everything <span className="whitespace-nowrap">{until}</span>
          </span>
          <span className="offer-dock-cta">{applied ? 'Applied' : 'Get it'}</span>
        </button>
        <button className="offer-dock-close" type="button" aria-label="Hide this offer for 3 days" onClick={dismiss}>
          <Icon icon={X} size="button" />
        </button>
      </section>

      <dialog
        ref={sheet}
        className="offer-sheet"
        aria-labelledby="offer-sheet-title"
        // A tap on the dimmed page outside the sheet closes it.
        onClick={(event) => {
          if (event.target === sheet.current) sheet.current.close();
        }}
      >
        <div className="offer-sheet-body">
          <h2 id="offer-sheet-title" className="offer-sheet-title">
            {offer.text}
          </h2>
          <p className="offer-sheet-sub">Braids, locs, every style and shop products, {until}.</p>
          <p className="offer-sheet-code">
            <span className="offer-code-chip">{offer.code}</span>
            <span className="offer-applied">
              <Icon icon={Check} size="button" />
              Applied for you
            </span>
          </p>
          <div className="grid gap-3">
            <Link className="offer-btn" href="/appointments/" onClick={() => sheet.current?.close()}>
              Build your look with {offer.label}
            </Link>
            {shop && (
              <Link className="offer-btn offer-btn-outline" href="/shop/" onClick={() => sheet.current?.close()}>
                Shop products
              </Link>
            )}
          </div>
          <p className="offer-sheet-note">It comes off at checkout. No typing needed.</p>
          <button className="offer-sheet-close" type="button" onClick={() => sheet.current?.close()}>
            Not now
          </button>
        </div>
      </dialog>
    </>
  );
}
