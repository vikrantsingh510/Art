'use client';

import { useEffect, useState } from 'react';

export function SiteAnnouncement({ lines = [] }) {
  const items = Array.isArray(lines) ? lines.filter(Boolean) : [];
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

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="site-announcement" aria-live="polite">
      <p>{items[index % items.length]}</p>
    </div>
  );
}
