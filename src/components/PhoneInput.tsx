'use client';

import { ChevronDown } from 'lucide-react';
import { Icon } from '@/components/icons';

import { useState } from 'react';
import { countries, type Country } from '@/data/countries';
import { field } from '@/lib/forms';

// Works out the country from a saved number like "+1 250 555 0142". Canada wins for +1.
function split(saved: string | null | undefined): { country: Country; number: string } {
  const value = (saved ?? '').trim();
  const match = value.match(/^(\+\d{1,4})\s*(.*)$/);
  if (match) {
    const found = countries.find((country) => country.dial === match[1]);
    if (found) return { country: found, number: match[2] };
  }
  return { country: countries[0], number: value };
}

// A phone number with its country code, sent as one value such as "+1 250 555 0142".
// The flag opens a list of every country; the code is shown before the number.
export default function PhoneInput({
  name = 'phone',
  defaultValue,
  required = false,
  placeholder = '250 555 0142',
  maxLength = 20,
}: {
  name?: string;
  defaultValue?: string | null;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  const start = split(defaultValue);
  const [country, setCountry] = useState(start.country);
  const [number, setNumber] = useState(start.number);

  return (
    <div className={`${field} flex items-center gap-2 !py-0 focus-within:border-ink`}>
      <input type="hidden" name={name} value={number.trim() ? `${country.dial} ${number.trim()}` : ''} />
      <label className="relative flex flex-none items-center gap-1.5 py-[0.75rem]">
        <span className="sr-only">Country code</span>
        <span className="text-[1.25rem] leading-none" aria-hidden="true">
          {country.flag}
        </span>
        <Icon icon={ChevronDown} size="status" className="text-soft" />
        <select
          className="absolute inset-0 cursor-pointer opacity-0"
          value={country.code}
          onChange={(event) => setCountry(countries.find((item) => item.code === event.target.value) ?? countries[0])}
        >
          {countries.map((item) => (
            <option key={item.code} value={item.code}>
              {item.flag} {item.name} ({item.dial})
            </option>
          ))}
        </select>
      </label>
      <span className="flex-none text-ink" aria-hidden="true">
        {country.dial}
      </span>
      <input
        className="w-full min-w-0 flex-1 bg-transparent py-[0.75rem] text-ink outline-none placeholder:text-soft"
        type="tel"
        autoComplete="tel-national"
        inputMode="tel"
        aria-label={`Phone number, after ${country.dial}`}
        value={number}
        onChange={(event) => setNumber(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        required={required}
      />
    </div>
  );
}
