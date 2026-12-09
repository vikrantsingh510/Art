'use client';

import { useEffect, useState } from 'react';
import { TOAST_DURATION_MS, TOAST_EVENT } from '@/lib/toast';

export function ToastViewport() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    function onToast(event) {
      const toast = event.detail;
      if (!toast?.message) {
        return;
      }
      setToasts((current) => [...current.slice(-2), toast]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== toast.id));
      }, TOAST_DURATION_MS);
    }

    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="site-toast-region" aria-live="polite" aria-relevant="additions">
      {toasts.map((toast) => (
        <p key={toast.id} className={`site-toast site-toast-${toast.type}`} role="status">
          {toast.message}
        </p>
      ))}
    </div>
  );
}
