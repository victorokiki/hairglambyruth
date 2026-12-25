'use client';

import { useState } from 'react';
import { addCoupon } from '@/app/admin/coupons/actions';
import { field, fieldLabel } from '@/lib/forms';

type Client = { email: string; name: string; visits: number; vip?: boolean };

const choice = 'flex min-h-11 cursor-pointer items-center gap-3';

// forVip: opened from Clients > VIP, so it starts with Ruth's VIPs chosen.
export default function CouponForm({ clients, forVip = false }: { clients: Client[]; forVip?: boolean }) {
  const [kind, setKind] = useState<'percent' | 'amount'>('percent');
  const [who, setWho] = useState<'everyone' | 'chosen'>(forVip ? 'chosen' : 'everyone');
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<string[]>(forVip ? clients.filter((client) => client.vip).map((client) => client.email) : []);
  const [banner, setBanner] = useState(false);

  const query = search.trim().toLowerCase();
  const shown = query ? clients.filter((client) => `${client.name} ${client.email}`.toLowerCase().includes(query)) : clients;
  const toggle = (email: string) => setChosen((list) => (list.includes(email) ? list.filter((item) => item !== email) : [...list, email]));

  return (
    <form className="grid gap-6" action={addCoupon}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={fieldLabel}>
          Code
          <input
            className={`${field} uppercase placeholder:normal-case`}
            name="code"
            placeholder="For example CHRISTMAS15"
            pattern="[A-Za-z0-9-]{3,20}"
            title="3 to 20 letters, numbers or dashes"
            maxLength={20}
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
          <span className="text-sm text-soft">Letters, numbers and dashes.</span>
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-2">Discount</legend>
          <div className="flex gap-2">
            <select className={`${field} !w-auto`} name="kind" value={kind} onChange={(event) => setKind(event.target.value as 'percent' | 'amount')} aria-label="Type of discount">
              <option value="percent">% off</option>
              <option value="amount">$ off</option>
            </select>
            <input
              className={`${field} min-w-0`}
              name="value"
              type="number"
              inputMode="decimal"
              min={kind === 'percent' ? 1 : 1}
              max={kind === 'percent' ? 100 : undefined}
              step={kind === 'percent' ? 1 : 0.01}
              placeholder={kind === 'percent' ? '15' : '20'}
              aria-label={kind === 'percent' ? 'Percent off' : 'Dollars off'}
              required
            />
          </div>
          <span className="text-sm text-soft">Applies to appointments and products.</span>
        </fieldset>
      </div>

      <fieldset className="grid gap-1">
        <legend className="mb-1 font-medium">Who can use it</legend>
        <label className={choice}>
          <input type="radio" name="who" value="everyone" checked={who === 'everyone'} onChange={() => setWho('everyone')} />
          Everyone, for sales like Christmas
        </label>
        <label className={choice}>
          <input type="radio" name="who" value="chosen" checked={who === 'chosen'} onChange={() => setWho('chosen')} />
          Only clients I choose
        </label>
      </fieldset>

      {who === 'chosen' && (
        <div className="grid gap-3 rounded-xl border border-ink/18 p-4">
          <label className={fieldLabel}>
            Find a client
            <input className={field} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or email" />
          </label>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-sm text-soft" aria-live="polite">
              {chosen.length === 0 ? 'Nobody chosen yet.' : `${chosen.length} chosen.`}
            </p>
            {clients.some((client) => client.vip) && (
              <button
                className="btn btn-outline btn-sm"
                type="button"
                onClick={() => setChosen((list) => [...new Set([...list, ...clients.filter((client) => client.vip).map((client) => client.email)])])}
              >
                Choose VIP clients ({clients.filter((client) => client.vip).length})
              </button>
            )}
            {chosen.length > 0 && (
              <button className="text-action" type="button" onClick={() => setChosen([])}>
                Clear
              </button>
            )}
          </div>
          {clients.length === 0 ? (
            <p>No clients yet. Add emails below.</p>
          ) : (
            <ul className="grid max-h-[22rem] gap-1 overflow-y-auto overscroll-contain no-scrollbar pr-1">
              {shown.map((client) => (
                <li key={client.email}>
                  <label className={`${choice} rounded-lg px-2`}>
                    <input type="checkbox" name="clients" value={client.email} checked={chosen.includes(client.email)} onChange={() => toggle(client.email)} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-medium">{client.name}</span> {client.vip && <span className="vip-pill">VIP</span>}{' '}
                      <span className="text-soft">{client.email}</span>
                    </span>
                    <span className="ml-auto shrink-0 text-[0.875rem] text-soft">
                      {client.visits === 0 ? 'No visits yet' : client.visits === 1 ? '1 visit' : `${client.visits} visits`}
                    </span>
                  </label>
                </li>
              ))}
              {shown.length === 0 && <li className="px-2 text-soft">No client matches that.</li>}
            </ul>
          )}
          {/* Chosen clients hidden by the search still go with the form. */}
          {chosen
            .filter((email) => !shown.some((client) => client.email === email))
            .map((email) => (
              <input key={email} type="hidden" name="clients" value={email} />
            ))}
          <label className={fieldLabel}>
            Other emails (optional)
            <textarea className={field} name="extraEmails" rows={2} placeholder="One per line, for clients who aren’t listed" />
          </label>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <label className={fieldLabel}>
          Starts (optional)
          <input className={field} type="date" name="startsOn" />
        </label>
        <label className={fieldLabel}>
          Ends (optional)
          <input className={field} type="date" name="endsOn" />
        </label>
        <label className={fieldLabel}>
          Total uses (optional)
          <input className={field} type="number" name="maxUses" min={1} step={1} inputMode="numeric" placeholder="No limit" />
        </label>
      </div>

      <label className={choice}>
        <input className="switch" type="checkbox" role="switch" name="onePerClient" defaultChecked />
        Each client can use it once
      </label>

      {who === 'everyone' && (
        <div className="grid gap-3">
          <label className={choice}>
            <input className="switch" type="checkbox" role="switch" name="showBanner" checked={banner} onChange={(event) => setBanner(event.target.checked)} />
            Show in the offer bar
          </label>
          {banner && (
            <label className={fieldLabel}>
              Bar message (optional)
              <input className={field} name="bannerText" maxLength={160} placeholder="Christmas offer: 15% off everything" />
              <span className="text-sm text-soft">Leave empty to show the discount and code.</span>
            </label>
          )}
        </div>
      )}

      <p>
        <button className="btn" type="submit">
          Create coupon
        </button>
      </p>
    </form>
  );
}
