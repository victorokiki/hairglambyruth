'use client';

import { Stage } from '@/components/stageshow/kit/stage';
import type { Act } from '@/components/stageshow/kit/act';
import { Phone } from '@/components/stageshow/kit/phone';
import { Roll } from '@/components/stageshow/kit/motion/Roll';
import { States } from '@/components/stageshow/kit/motion/States';
import { addOns, braids, cornrows, depositCents, formatCents, type Inches, type Size } from '@/data/services';
import './BookingDemo.css';

// An illustration of booking, not a working form: prices come from the real list, and the
// tappable-looking parts are drawn. The real form, Build your look, is on the same page.

type Style = 'braids' | 'cornrows';
type Pay = 'idle' | 'busy' | 'paid';
type Scene = {
  screen: 0 | 1 | 2;
  style: Style;
  length: Inches;
  size: Size;
  cart: 0 | 1 | 2;
  wash: boolean;
  beads: boolean;
  day: string | null;
  time: string | null;
  pay: Pay;
};

const START: Scene = { screen: 0, style: 'braids', length: 18, size: 'Medium', cart: 0, wash: false, beads: false, day: null, time: null, pay: 'idle' };
const REST = { x: 200, y: 300 };

const STYLES: { id: Style; label: string }[] = [
  { id: 'braids', label: 'Braids or twists' },
  { id: 'cornrows', label: 'Cornrows' },
];
const LENGTHS: { inches: Inches; label: string }[] = [
  { inches: 12, label: 'Shoulder' },
  { inches: 18, label: 'Bra' },
  { inches: 30, label: 'Butt' },
];
const SIZES: Size[] = ['Small', 'Medium', 'Large'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = ['9am', '3pm'];

// The look the animation ends on. Later screens always show it, so nothing changes out of sight.
const BRAIDS = braids[30].Small?.price ?? 0;
const CORNROWS = cornrows[30].Small?.price ?? 0;
const extraPrice = (name: string) => addOns.find((item) => item.name === name)?.price ?? 0;
const WASH = extraPrice('Hair wash');
const BEADS = extraPrice('Beads');
const STYLES_TOTAL = BRAIDS + CORNROWS;
const VISIT_TOTAL = STYLES_TOTAL + WASH + BEADS;
const VISIT_DEPOSIT = depositCents(VISIT_TOTAL);
// It tells its story with these styles and extras, so a salon that doesn't offer them all doesn't show it.
const CAN_SHOW = WASH > 0 && BEADS > 0 && LENGTHS.every(({ inches }) => SIZES.every((size) => braids[inches][size] && cornrows[inches][size]));

const script = async (a: Act<Scene>) => {
  await a.wait(1000);
  a.mark('length');
  await a.click('length-30');
  a.put({ length: 30 });
  await a.wait(600);
  a.mark('size');
  await a.click('size-Small');
  a.put({ size: 'Small' });
  await a.wait(900);
  a.mark('first-style');
  await a.click('add');
  a.put({ cart: 1 });
  await a.wait(1000);
  a.mark('second-style');
  await a.click('style-cornrows');
  a.put({ style: 'cornrows' });
  await a.wait(900);
  await a.click('add');
  a.put({ cart: 2 });
  await a.wait(1100);
  a.mark('cart');
  await a.click('add');
  a.put({ screen: 1 });
  await a.wait(1100);
  a.mark('extras');
  await a.click('extra-wash');
  a.put({ wash: true });
  await a.wait(500);
  await a.click('extra-beads');
  a.put({ beads: true });
  await a.wait(900);
  await a.click('to-time');
  a.put({ screen: 2 });
  await a.wait(1100);
  a.mark('time');
  await a.click('day-Thu');
  a.put({ day: 'Thu' });
  await a.wait(450);
  await a.click('time-3pm');
  a.put({ time: '3pm' });
  await a.wait(800);
  a.mark('pay');
  await a.click('pay');
  a.put({ pay: 'busy' });
  await a.wait(900);
  a.put({ pay: 'paid' });
  await a.wait(3000);
  a.mark('done');
  await a.click('pay');
  // The first two screens are out of sight, so their choices can reset without being seen.
  await a.snap({ style: 'braids', length: 18, size: 'Medium', cart: 0, wash: false, beads: false });
  a.put({ screen: 0 });
  await a.wait(800);
  await a.snap({ day: null, time: null, pay: 'idle' });
  await a.move(REST);
  await a.wait(300);
};

function Cart({ count }: { count: number }) {
  return (
    <span className="bd-cart">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8h12l1 12H5L6 8Z" />
        <path d="M9 10V7a3 3 0 0 1 6 0v3" />
      </svg>
      {count > 0 && <b>{count}</b>}
    </span>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <i className="bd-tick" data-on={on || undefined}>
      {on && (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 13l4 4 10-10" />
        </svg>
      )}
    </i>
  );
}

export default function BookingDemo() {
  if (!CAN_SHOW) return null;
  return (
    <div
      className="booking-demo"
      role="img"
      aria-label="Animation of booking on a phone: adding two styles to the cart, ticking extras, choosing one time for the visit, then paying the deposit."
    >
      <Stage<Scene>
        width={400}
        height={560}
        compact={{ below: 390, width: 358, height: 560 }}
        theme="dark"
        initial={START}
        poster={{ screen: 2, style: 'cornrows', length: 30, size: 'Small', cart: 2, wash: true, beads: true, day: 'Thu', time: '3pm', pay: 'paid' }}
        script={script}
        cursor={{ at: REST, style: 'touch' }}
      >
        {(s, _rect, layout) => {
          const table = s.style === 'braids' ? braids : cornrows;
          const price = table[s.length][s.size]!.price;
          const deposit = depositCents(price);
          const booked = s.pay === 'paid';
          const visit = STYLES_TOTAL + (s.wash ? WASH : 0) + (s.beads ? BEADS : 0);
          return (
            <Phone width={layout === 'compact' ? 326 : 340} dark wallpaper="#2a1609" className="bd-phone">
              <img className="bd-photo" src="/photos/box-braids-750.webp" alt="" />
              <div className="bd-track" style={{ transform: `translateX(${s.screen * -402}px)` }}>
                <div className="bd-pane">
                  <div className="bd-title">
                    Build your look
                    <Cart count={s.cart} />
                  </div>
                  <div className="bd-seg">
                    {STYLES.map(({ id, label }) => (
                      <span key={id} data-target={`style-${id}`} data-on={s.style === id || undefined}>
                        {label}
                      </span>
                    ))}
                  </div>
                  <div className="bd-seg">
                    {LENGTHS.map(({ inches, label }) => (
                      <span key={inches} data-target={`length-${inches}`} data-on={s.length === inches || undefined}>
                        {label} <small>{inches}″</small>
                      </span>
                    ))}
                  </div>
                  <div className="bd-seg">
                    {SIZES.map((size) => (
                      <span key={size} data-target={`size-${size}`} data-on={s.size === size || undefined}>
                        {size}
                      </span>
                    ))}
                  </div>
                  <div className="bd-total">
                    <div className="bd-price">
                      <Roll>{`$${price}`}</Roll>
                    </div>
                    <div className="bd-note">
                      <b>
                        <Roll>{formatCents(deposit)}</Roll>
                      </b>{' '}
                      deposit
                    </div>
                  </div>
                  <div className="bd-btn" data-target="add">
                    <States
                      value={s.cart === 2 ? 'next' : s.cart === 1 && s.style === 'braids' ? 'added' : 'add'}
                      states={{ add: 'Add to cart', added: 'Added', next: `Choose a time, $${STYLES_TOTAL} total` }}
                    />
                  </div>
                </div>

                <div className="bd-pane">
                  <div className="bd-title">
                    Your cart
                    <Cart count={2} />
                  </div>
                  <div className="bd-lines">
                    <div>
                      <span>30″ braids, small</span>
                      <b>${BRAIDS}</b>
                    </div>
                    <div>
                      <span>30″ cornrows, small</span>
                      <b>${CORNROWS}</b>
                    </div>
                  </div>
                  <div className="bd-check" data-target="extra-wash">
                    <Tick on={s.wash} />
                    Hair wash
                    <em>+${WASH}</em>
                  </div>
                  <div className="bd-check" data-target="extra-beads">
                    <Tick on={s.beads} />
                    Beads
                    <em>+${BEADS}</em>
                  </div>
                  <div className="bd-sum">
                    <span>Visit total</span>
                    <b>
                      <Roll>{`$${visit}`}</Roll>
                    </b>
                  </div>
                  <div className="bd-btn" data-target="to-time">
                    Choose a time
                  </div>
                </div>

                <div className="bd-pane">
                  <div className="bd-title">
                    <Roll>{booked ? 'You’re booked' : 'Choose a time'}</Roll>
                  </div>
                  <div className="bd-days">
                    {DAYS.map((day) => (
                      <span key={day} data-target={`day-${day}`} data-on={s.day === day || undefined}>
                        {day}
                      </span>
                    ))}
                  </div>
                  <div className="bd-times">
                    {TIMES.map((time) => (
                      <span key={time} data-target={`time-${time}`} data-on={s.time === time || undefined}>
                        {time}
                      </span>
                    ))}
                  </div>
                  <div className="bd-sub">
                    <Roll>{booked ? 'Thu at 3pm. See you then.' : 'All your styles, at one visit.'}</Roll>
                  </div>
                  <div className="bd-sum">
                    <span>Deposit today</span>
                    <b>{formatCents(VISIT_DEPOSIT)}</b>
                  </div>
                  <div className="bd-btn" data-target="pay">
                    <States value={s.pay} states={{ idle: `Pay ${formatCents(VISIT_DEPOSIT)}`, busy: 'Processing', paid: 'Done' }} />
                  </div>
                </div>
              </div>
            </Phone>
          );
        }}
      </Stage>
    </div>
  );
}
