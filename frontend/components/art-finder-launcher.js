'use client';

import { useRef, useState } from 'react';
import { ArtFinderModal } from '@/components/art-finder-modal';

export function ArtFinderLauncher({
  className,
  children,
  listArtworks,
  getWhatsappEnquiry,
}) {
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  function openModal() {
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
    setSessionKey((value) => value + 1);
    queueMicrotask(() => triggerRef.current?.focus?.());
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className || 'home-tool'}
        data-gallery-tool="art-finder"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openModal}
      >
        {children}
      </button>
      <ArtFinderModal
        key={sessionKey}
        open={open}
        onClose={closeModal}
        listArtworks={listArtworks}
        getWhatsappEnquiry={getWhatsappEnquiry}
      />
    </>
  );
}
