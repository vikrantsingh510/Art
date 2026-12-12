'use client';

import { showToast } from '@/lib/toast';

async function copyText(value) {
  const text = String(value || '').trim();
  if (!text) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.left = '-9999px';
  document.body.appendChild(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  return ok;
}

export function ArtworkPdpShare({ url, className = 'pdp-action' }) {
  const href = String(url || '').trim();
  if (!href) {
    return null;
  }

  async function copy() {
    try {
      const ok = await copyText(href);
      showToast({
        type: ok ? 'success' : 'error',
        message: ok ? 'Link copied' : 'The link could not be copied.',
      });
    } catch {
      showToast({ type: 'error', message: 'The link could not be copied.' });
    }
  }

  return (
    <button
      type="button"
      className={className}
      data-testid="pdp-share"
      onClick={copy}
    >
      Copy link
    </button>
  );
}
