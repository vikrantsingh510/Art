'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { AdminNav } from './admin-nav';
import { IconClose, IconMenu } from './icons';
import { LogoutButton } from './logout-button';
import { PageTransition } from './page-transition';

export function AdminShell({ user, children }) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const closeRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    const toggleButton = toggleRef.current;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      toggleButton?.focus();
    };
  }, [open]);

  function closeNav() {
    setOpen(false);
  }

  return (
    <div className={`admin-shell${open ? ' is-nav-open' : ''}`}>
      <button
        type="button"
        className={`admin-nav-overlay${open ? ' is-open' : ''}`}
        aria-label="Close navigation"
        tabIndex={open ? 0 : -1}
        onClick={closeNav}
      />
      <aside id={drawerId} className="admin-shell-nav space-y-8" aria-label="Curatorial navigation">
        <div className="admin-nav-head">
          <div>
            <p className="font-display tracking-[0.16em] uppercase">Maison d&apos;Art</p>
            <p className="label-sm text-patina mt-2">Curatorial console</p>
          </div>
          <button
            ref={closeRef}
            className="admin-nav-close"
            type="button"
            onClick={closeNav}
            aria-label="Close navigation"
          >
            <IconClose />
          </button>
        </div>
        <AdminNav onNavigate={closeNav} />
        <p className="text-xs text-patina">Archival protocol: private lots stay path-only. No live dispatch or payment controls.</p>
        <Link href="/" className="text-link block">View salon</Link>
      </aside>
      <div className="admin-shell-main min-w-0">
        <header className="admin-shell-header px-6 md:px-10 border-b border-fillet flex items-center justify-between gap-4">
          <div className="admin-header-title flex items-center gap-3 min-w-0">
            <button
              ref={toggleRef}
              type="button"
              className="admin-nav-toggle"
              aria-expanded={open}
              aria-controls={drawerId}
              onClick={() => setOpen(true)}
            >
              <IconMenu />
              <span>Menu</span>
            </button>
            <p className="label-md text-patina hidden sm:block">Salon curatorial portal — atelier-direct management</p>
          </div>
          <div className="flex items-center gap-4 min-w-0">
            <span className="label-sm admin-header-account">{user.fullName || user.email}</span>
            <LogoutButton />
          </div>
        </header>
        <div className="admin-shell-content px-6 md:px-10 py-10">
          <PageTransition>{children}</PageTransition>
        </div>
      </div>
    </div>
  );
}
