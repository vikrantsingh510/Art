'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  CURRENCY_GROUPS,
  DEFAULT_CURRENCY,
  applyCurrency,
  getCurrency,
  getCurrencyMeta,
  subscribeCurrency,
} from '@/lib/currency';

function subscribe(listener) {
  return subscribeCurrency(listener);
}

function getSnapshot() {
  return getCurrency();
}

function getServerSnapshot() {
  return DEFAULT_CURRENCY;
}

function menuPosition(trigger, variant) {
  if (!trigger || typeof window === 'undefined') {
    return null;
  }
  const rect = trigger.getBoundingClientRect();
  const gap = 6;
  const edge = 8;
  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;
  const spaceBelow = viewportHeight - rect.bottom - gap - edge;
  const spaceAbove = rect.top - gap - edge;
  const openBelow = spaceBelow >= 140 || spaceBelow >= spaceAbove;
  const available = Math.max(96, openBelow ? spaceBelow : spaceAbove);
  const nextPos = {
    maxHeight: `${Math.round(available)}px`,
  };
  if (openBelow) {
    nextPos.top = Math.round(rect.bottom + gap);
  } else {
    nextPos.bottom = Math.round(viewportHeight - rect.top + gap);
  }
  if (variant === 'util') {
    nextPos.left = Math.round(Math.min(Math.max(edge, rect.left), Math.max(edge, viewportWidth - 156 - edge)));
  } else {
    nextPos.right = Math.round(Math.max(edge, viewportWidth - rect.right));
  }
  return nextPos;
}

export function CurrencySelect({ variant = 'mast' }) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const code = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const selected = getCurrencyMeta(code);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function onPointer(event) {
      const target = event.target;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }

    function updatePosition() {
      const nextPos = menuPosition(triggerRef.current, variant);
      if (nextPos) {
        setMenuPos(nextPos);
      }
    }

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, variant]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const nextPos = menuPosition(triggerRef.current, variant);
    if (!nextPos) {
      return;
    }
    setMenuPos(nextPos);
    setOpen(true);
  }

  function selectCode(next) {
    applyCurrency(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const menu = open && menuPos && typeof document !== 'undefined'
    ? createPortal(
      <div
        ref={menuRef}
        id={menuId}
        className="site-currency-menu"
        role="listbox"
        aria-label="Currency"
        style={menuPos}
      >
        {CURRENCY_GROUPS.map((group) => (
          <div key={group.id} className="site-currency-group" role="group" aria-label={group.label}>
            <p className="site-currency-group-label">{group.label}</p>
            {group.codes.map((item) => {
              const meta = getCurrencyMeta(item);
              const isSelected = item === code;
              return (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={isSelected ? 'site-currency-option is-selected' : 'site-currency-option'}
                  onClick={() => selectCode(item)}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        ))}
      </div>,
      document.body,
    )
    : null;

  return (
    <div className={`site-currency site-currency-${variant}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="site-currency-select"
        aria-label="Currency"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        title={selected.name}
        suppressHydrationWarning
        onClick={toggleMenu}
      >
        {selected.label}
      </button>
      {menu}
    </div>
  );
}
