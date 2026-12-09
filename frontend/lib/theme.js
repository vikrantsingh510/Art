export const THEME_STORAGE_KEY = 'nz_theme';
export const THEME_DARK_CLASS = 'nz-dark';

const listeners = new Set();

function emitThemeChange() {
  listeners.forEach((listener) => listener());
}

export function subscribeTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readStoredTheme() {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (value === 'dark' || value === 'light') {
      return value;
    }
  } catch {
    return null;
  }
  return null;
}

export function preferredTheme() {
  const stored = readStoredTheme();
  if (stored) {
    return stored;
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  const root = document.documentElement;
  root.classList.toggle(THEME_DARK_CLASS, next === 'dark');
  root.style.colorScheme = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Persistence is best-effort; the in-document class still applies.
  }
  emitThemeChange();
  return next;
}

export function isDarkThemeApplied() {
  return document.documentElement.classList.contains(THEME_DARK_CLASS);
}

export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{if(location.pathname.indexOf('/admin')===0)return;var k=${JSON.stringify(THEME_STORAGE_KEY)};var t=localStorage.getItem(k);var dark=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle(${JSON.stringify(THEME_DARK_CLASS)},dark);document.documentElement.style.colorScheme=dark?'dark':'light';}catch(e){}})();`;
