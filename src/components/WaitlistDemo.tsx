'use client';

import { Stage } from '@/components/stageshow/kit/stage';
import type { Act } from '@/components/stageshow/kit/act';
import { Roll } from '@/components/stageshow/kit/motion/Roll';
import { States } from '@/components/stageshow/kit/motion/States';
import './BookingDemo.css';
import './SiteDemos.css';

// The waitlist in one card: a full day, joining it, then the email's news arriving as a banner and
// the held time booked. An illustration; the real thing lives in the cart's calendar.

type Scene = {
  day: string | null;
  part: 'any' | 'evening';
  join: 'idle' | 'busy' | 'joined';
  news: boolean;
  book: 'idle' | 'busy' | 'booked';
};

const START: Scene = { day: null, part: 'any', join: 'idle', news: false, book: 'idle' };
const REST = { x: 330, y: 300 };
const DAYS = [
  { id: 'Mon', n: 17 },
  { id: 'Tue', n: 18 },
  { id: 'Wed', n: 19, full: true },
  { id: 'Thu', n: 20, full: true },
  { id: 'Fri', n: 21 },
  { id: 'Sat', n: 22 },
];

const script = async (a: Act<Scene>) => {
  await a.wait(1000);
  a.mark('full-day');
  await a.click('day-Thu');
  a.put({ day: 'Thu' });
  await a.wait(1000);
  await a.click('part-evening');
  a.put({ part: 'evening' });
  await a.wait(600);
  a.mark('join');
  await a.click('join');
  a.put({ join: 'busy' });
  await a.wait(700);
  a.put({ join: 'joined' });
  await a.wait(1600);
  a.mark('news');
  a.put({ news: true });
  await a.wait(1500);
  await a.click('book');
  a.put({ book: 'busy' });
  await a.wait(700);
  a.put({ book: 'booked' });
  await a.wait(3000);
  a.mark('done');
  // Closing the banner is the visible cause of the reset.
  await a.click('close');
  a.put({ news: false });
  await a.wait(500);
  await a.snap({ day: null, part: 'any', join: 'idle', book: 'idle' });
  await a.move(REST);
  await a.wait(300);
};

export default function WaitlistDemo() {
  return (
    <div
      className="booking-demo waitlist-demo"
      role="img"
      aria-label="Animation of the waitlist: Thursday is full, joining its waitlist for the evening, then an email saying 8pm opened and is held, and booking it."
    >
      <Stage<Scene>
        width={400}
        height={360}
        compact={{ below: 390, width: 358, height: 360 }}
        theme="dark"
        initial={START}
        poster={{ day: 'Thu', part: 'evening', join: 'joined', news: true, book: 'booked' }}
        script={script}
        cursor={{ at: REST, style: 'touch' }}
      >
        {(s) => (
          <div className="wd-card">
            <div className="wd-head">
              <b>November</b>
              <span className="sd-muted">Choose a day</span>
            </div>
            <div className="wd-days">
              {DAYS.map((day) => (
                <span key={day.id} data-target={`day-${day.id}`} data-full={day.full || undefined} data-on={s.day === day.id || undefined}>
                  <small>{day.id}</small>
                  {day.n}
                  {day.full && <i aria-hidden="true" />}
                </span>
              ))}
            </div>
            <div className="wd-panel" data-open>
              <b>
                <Roll>{s.join === 'joined' ? 'You’re on the waitlist' : s.day ? 'Thursday is full' : 'Full days have a waitlist'}</Roll>
              </b>
              <div className="wd-parts">
                <span data-target="part-any" data-on={s.part === 'any' || undefined}>
                  Any time
                </span>
                <span data-target="part-evening" data-on={s.part === 'evening' || undefined}>
                  Evening
                </span>
              </div>
              <div className="bd-btn wd-join" data-target="join">
                <States value={s.join} states={{ idle: 'Join the waitlist', busy: 'Joining', joined: 'We’ll email you' }} />
              </div>
            </div>
            <div className="wd-news" data-open={s.news || undefined}>
              <span className="sd-ticket wd-bell" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <b>A time opened</b>
                <span className="sd-muted">
                  <Roll>{s.book === 'booked' ? 'Thu at 8pm. You’re booked.' : 'Thu at 8pm is held for 2 hours'}</Roll>
                </span>
              </span>
              <span className="sd-use" data-target="book">
                <States value={s.book} states={{ idle: 'Book it', busy: 'Paying', booked: 'Booked' }} />
              </span>
              <span className="wd-close" data-target="close" aria-hidden="true">
                ×
              </span>
            </div>
          </div>
        )}
      </Stage>
    </div>
  );
}

