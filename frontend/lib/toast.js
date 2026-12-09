export const TOAST_EVENT = 'nz-toast';
export const TOAST_DURATION_MS = 2400;

export function showToast({ type = 'info', message } = {}) {
  const text = String(message || '').trim();
  if (!text || typeof window === 'undefined') {
    return;
  }
  const tone = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'info';
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, {
    detail: { type: tone, message: text, id: `${Date.now()}-${Math.random().toString(16).slice(2)}` },
  }));
}

