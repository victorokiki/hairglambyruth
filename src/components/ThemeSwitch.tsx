'use client';

import { useEffect, useState } from 'react';
import Switch from '@/components/Switch';
import { toggleTheme } from '@/lib/theme';

// Dark mode, for the admin and client menus, where the public header with its theme button is hidden.
export default function ThemeSwitch() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');
  }, []);
  return (
    <div className="admin-link">
      <Switch
        className="w-full justify-between"
        type="button"
        on={dark}
        label="Dark mode"
        onClick={() => {
          toggleTheme();
          setDark(document.documentElement.dataset.theme === 'dark');
        }}
      />
    </div>
  );
}
