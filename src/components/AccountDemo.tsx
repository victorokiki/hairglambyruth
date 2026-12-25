'use client';

import { site } from '@/data/site';
import { Stage } from '@/components/stageshow/kit/stage';
import type { Act } from '@/components/stageshow/kit/act';
import { Phone } from '@/components/stageshow/kit/phone';
import { Roll } from '@/components/stageshow/kit/motion/Roll';
import { States } from '@/components/stageshow/kit/motion/States';
import './BookingDemo.css';
import './SiteDemos.css';

// An illustration of a client's account, not the real one: their next visit, asking Ruth for a new
// time, and an offer saved for checkout. Same glass phone as the booking demo, so they read as a set.

type Scene = {
  screen: 0 | 1;
  day: string | null;
  time: string | null;
  send: 'idle' | 'busy' | 'sent';
  asked: boolean;
  offer: boolean;
};

const START: Scene = { screen: 0, day: null, time: null, send: 'idle', asked: false, offer: false };
const REST = { x: 200, y: 300 };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMES = ['9am', '3pm'];

const script = async (a: Act<Scene>) => {
  await a.wait(1200);
  a.mark('reschedule');
  await a.click('reschedule');
  a.put({ screen: 1 });
  await a.wait(1100);
  a.mark('pick');
  await a.click('day-Fri');
  a.put({ day: 'Fri' });
  await a.wait(450);
  await a.click('time-9am');
  a.put({ time: '9am' });
  await a.wait(800);
  a.mark('send');
  await a.click('send');
  a.put({ send: 'busy' });
  await a.wait(800);
  a.put({ send: 'sent' });
  await a.wait(1100);
  a.put({ screen: 0, asked: true });
  await a.wait(1600);
  a.mark('offer');
  await a.click('offer');
  a.put({ offer: true });
  await a.wait(3000);
  a.mark('done');
  // The request screen is out of sight, so it can reset unseen; the home screen resets on a tap.
  await a.snap({ day: null, time: null, send: 'idle' });
  await a.click('offer');
  a.put({ offer: false, asked: false });
  await a.move(REST);
  await a.wait(400);
};

export default function AccountDemo() {
  return (
    <div
      className="booking-demo"
      role="img"
      aria-label={`Animation of a client account on a phone: the next appointment, asking ${site.owner} to move it to Friday at 9am, then saving an offer for checkout.`}
    >
      <Stage<Scene>
        width={400}
        height={560}
        compact={{ below: 390, width: 358, height: 560 }}
        theme="dark"
        initial={START}
        poster={{ screen: 0, day: 'Fri', time: '9am', send: 'sent', asked: true, offer: true }}
        script={script}
        cursor={{ at: REST, style: 'touch' }}
      >
        {(s, _rect, layout) => (
          <Phone width={layout === 'compact' ? 326 : 340} dark wallpaper="#2a1609" className="bd-phone">
            <img className="bd-photo" src="/photos/beaded-750.webp" alt="" />
            <div className="bd-track" style={{ transform: `translateX(${s.screen * -402}px)` }}>
              <div className="bd-pane">
                <div className="bd-title">
                  <span>Hi, Tasha</span>
                  <span className="sd-avatar">TC</span>
                </div>
                <div className="sd-card">
                  <span className="sd-kicker">Next appointment</span>
                  <b className="sd-when">Thu, Nov 20 · 3:00 PM</b>
                  <span className="sd-muted">30″ braids, small · $54 left to pay</span>
                  <span className="sd-state" data-on={s.asked || undefined}>
                    <Roll>{s.asked ? 'Asked to move to Fri at 9am' : 'Confirmed'}</Roll>
                  </span>
                </div>
                <div className="sd-actions">
                  <span className="sd-ghost" data-target="reschedule">
                    Reschedule
                  </span>
                  <span className="sd-ghost">Change style</span>
                </div>
                <div className="sd-offer" data-target="offer" data-on={s.offer || undefined}>
                  <span className="sd-ticket" aria-hidden="true">
                    %
                  </span>
                  <span className="min-w-0 flex-1">
                    <b>15% off everything</b>
                    <span className="sd-muted">CHRISTMAS15 · until Dec 24</span>
                  </span>
                  <span className="sd-use">
                    <States value={s.offer ? 'saved' : 'use'} states={{ use: 'Use', saved: 'Saved' }} />
                  </span>
                </div>
              </div>

              <div className="bd-pane">
                <div className="bd-title">Ask for a new time</div>
                <span className="bd-sub">{site.owner} confirms by email.</span>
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
                <div className="bd-sum">
                  <span>New time</span>
                  <b>
                    <Roll>{s.day && s.time ? `${s.day} at ${s.time}` : 'Choose one'}</Roll>
                  </b>
                </div>
                <div className="bd-btn" data-target="send">
                  <States value={s.send} states={{ idle: 'Send request', busy: 'Sending', sent: 'Request sent' }} />
                </div>
              </div>
            </div>
          </Phone>
        )}
      </Stage>
    </div>
  );
}
