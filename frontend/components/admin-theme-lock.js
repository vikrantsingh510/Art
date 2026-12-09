'use client';

import { useEffect } from 'react';
import { THEME_DARK_CLASS } from '@/lib/theme';

export function AdminThemeLock() {
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains(THEME_DARK_CLASS);
    root.classList.remove(THEME_DARK_CLASS);
    root.style.colorScheme = 'light';
    return () => {
      if (hadDark) {
        root.classList.add(THEME_DARK_CLASS);
        root.style.colorScheme = 'dark';
      }
    };
  }, []);

  return null;
}
