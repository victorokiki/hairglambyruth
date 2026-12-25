'use client';

import { useState } from 'react';

type Bar = { key: string; label: string; full: string; value: number };
export type Month = { month: string; cents: number; count: number };
const money = (cents: number) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(cents / 100);
const plural = (n: number) => `${n} ${n === 1 ? 'appointment' : 'appointments'}`;
const name = (month: string, style: 'short' | 'long') =>
  new Intl.DateTimeFormat('en-CA', { month: style, ...(style === 'long' && { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(`${month}-15T00:00:00Z`));

// Bars from zero, on one scale. Each shows its value on hover, tap or focus, and all of them in the table.
function Bars({ bars, show, wide = false, name }: { bars: Bar[]; show: (value: number) => string; wide?: boolean; name: string }) {
  const peak = Math.max(...bars.map((bar) => bar.value), 0);
  if (peak === 0) return <p className="text-soft">Nothing in this time yet.</p>;
  return (
    <div>
      <div className={wide ? 'x-plot x-plot-wide' : 'x-plot'}>
        {!wide && <span className="x-peak">{show(peak)}</span>}
        {bars.map((bar) => (
          <div key={bar.key} className="x-col" tabIndex={0} role="img" aria-label={`${bar.full}: ${show(bar.value)}`}>
            {wide && <b style={{ bottom: `${(bar.value / peak) * 88}%` }}>{show(bar.value)}</b>}
            <i style={{ height: `${(bar.value / peak) * (wide ? 88 : 100)}%` }} />
            <span className="x-tip">
              <strong>{show(bar.value)}</strong>
              {bar.full}
            </span>
          </div>
        ))}
      </div>
      <div className="x-axis" aria-hidden>
        {bars.map((bar) => (
          <span key={bar.key}>{bar.label}</span>
        ))}
      </div>
      <details className="x-as-table">
        <summary>Show as a table</summary>
        <table>
          <caption className="sr-only">{name}</caption>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key}>
                <th scope="row">{bar.full}</th>
                <td>{show(bar.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function YearChart({ months, owner }: { months: Month[]; owner: boolean }) {
  const [showMoney, setMoney] = useState(owner);
  return (
    <section className="glass glass-dim glass-pad" aria-labelledby="year">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="year" className="admin-h2">{showMoney ? 'Money collected' : 'Appointments'}</h2>
          <p className="text-soft">Last 12 months</p>
        </div>
        {owner && (
          <div className="x-seg" role="group" aria-label="Show in the chart">
            <button type="button" aria-pressed={showMoney} onClick={() => setMoney(true)}>Money</button>
            <button type="button" aria-pressed={!showMoney} onClick={() => setMoney(false)}>Appointments</button>
          </div>
        )}
      </div>
      <Bars name="By month" show={showMoney ? money : plural} bars={months.map((m) => ({ key: m.month, label: name(m.month, 'short'), full: name(m.month, 'long'), value: showMoney ? m.cents : m.count }))} />
    </section>
  );
}

export function WeekChart({ days }: { days: Bar[] }) {
  return (
    <section className="glass glass-dim glass-pad" aria-labelledby="week">
      <h2 id="week" className="admin-h2">This week</h2>
      <p className="text-soft">Appointments each day</p>
      <Bars name="By day" wide show={(n) => String(n)} bars={days} />
    </section>
  );
}
