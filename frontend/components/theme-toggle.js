'use client';

import { useSyncExternalStore } from 'react';
import { applyTheme, isDarkThemeApplied, subscribeTheme } from '@/lib/theme';

function subscribe(listener) {
  return subscribeTheme(listener);
}

function getSnapshot() {
  return isDarkThemeApplied();
}

function getServerSnapshot() {
  return false;
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggle() {
    applyTheme(dark ? 'light' : 'dark');
  }

  return (
    <button
      type="button"
      className="site-theme-toggle"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={dark}
      onClick={toggle}
    >
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.2 6.2 7.6 7.6M16.4 16.4l1.4 1.4M17.8 6.2 16.4 7.6M7.6 16.4 6.2 17.8" />
      </svg>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16 13a6 6 0 0 1-7-8 7 7 0 1 0 8 8Z" />
      </svg>
      <span className="site-theme-knob" />
    </button>
  );
}
