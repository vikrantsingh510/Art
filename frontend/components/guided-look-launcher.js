'use client';

import { useCallback, useRef, useState } from 'react';
import { GuidedLookModal } from '@/components/guided-look-modal';
import { createBrowserArtApi } from '@/lib/browser-api';
import { isGuidedLookAvailable } from '@/lib/guided-look';

export function GuidedLookLauncher({
  artwork = null,
  variant = 'button',
  className,
  children,
}) {
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(artwork);
  const [catalogue, setCatalogue] = useState(artwork ? [artwork] : []);
  const [loadingCatalogue, setLoadingCatalogue] = useState(false);

  const loadCatalogue = useCallback(async () => {
    setLoadingCatalogue(true);
    try {
      const client = await createBrowserArtApi();
      const data = await client.listArtworks({ guidedLook: 'available', limit: 100 });
      const items = Array.isArray(data?.items)
        ? data.items.filter((item) => item.status === 'published' && isGuidedLookAvailable(item))
        : [];
      setCatalogue(items);
      setSelected((current) => {
        if (current && items.some((item) => item.id === current.id)) {
          return items.find((item) => item.id === current.id) || current;
        }
        return current;
      });
    } catch {
      setCatalogue(artwork ? [artwork] : []);
    } finally {
      setLoadingCatalogue(false);
    }
  }, [artwork]);

  function openModal() {
    setSelected(artwork);
    setOpen(true);
    loadCatalogue();
  }

  function closeModal() {
    setOpen(false);
    queueMicrotask(() => triggerRef.current?.focus?.());
  }

  const trigger = variant === 'tool' ? (
    <button
      ref={triggerRef}
      type="button"
      className={className || 'home-tool'}
      data-gallery-tool="guided-look"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={openModal}
    >
      {children}
    </button>
  ) : (
    <button
      ref={triggerRef}
      type="button"
      className={className || 'btn-secondary w-full'}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={openModal}
    >
      {children || 'Guided look'}
    </button>
  );

  return (
    <>
      {trigger}
      <GuidedLookModal
        open={open}
        onClose={closeModal}
        artwork={selected}
        catalogue={catalogue}
        loadingCatalogue={loadingCatalogue}
        onSelectArtwork={setSelected}
      />
    </>
  );
}
