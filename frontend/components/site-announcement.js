'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_ANNOUNCEMENT_LINES } from '@/lib/site-settings';

export function SiteAnnouncement({ lines = [] }) {
  const configured = Array.isArray(lines) ? lines.map((line) => String(line || '').trim()).filter(Boolean) : [];
  const items = configured.length > 0 ? configured : DEFAULT_ANNOUNCEMENT_LINES;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (items.length < 2 || reduced) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [items.length]);

  return (
    <div className="site-announcement" aria-live="polite">
      <p>{items[index % items.length]}</p>
    </div>
  );
}
