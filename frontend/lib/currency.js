export const CURRENCY_STORAGE_KEY = 'nz_currency';
export const DEFAULT_CURRENCY = 'INR';
export const CURRENCY_DATA_ATTR = 'data-currency';

export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', label: '₹ INR', name: 'Indian rupee' },
  USD: { code: 'USD', symbol: '$', label: '$ USD', name: 'US dollar' },
  EUR: { code: 'EUR', symbol: '€', label: '€ EUR', name: 'Euro' },
  GBP: { code: 'GBP', symbol: '£', label: '£ GBP', name: 'British pound' },
  AED: { code: 'AED', symbol: 'AED', label: 'AED', name: 'UAE dirham' },
  SGD: { code: 'SGD', symbol: 'S$', label: 'S$ SGD', name: 'Singapore dollar' },
  AUD: { code: 'AUD', symbol: 'A$', label: 'A$ AUD', name: 'Australian dollar' },
  CAD: { code: 'CAD', symbol: 'C$', label: 'C$ CAD', name: 'Canadian dollar' },
  JPY: { code: 'JPY', symbol: '¥', label: '¥ JPY', name: 'Japanese yen' },
  CHF: { code: 'CHF', symbol: 'CHF', label: 'CHF', name: 'Swiss franc' },
  HKD: { code: 'HKD', symbol: 'HK$', label: 'HK$ HKD', name: 'Hong Kong dollar' },
  SAR: { code: 'SAR', symbol: 'SAR', label: 'SAR', name: 'Saudi riyal' },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES);

export const CURRENCY_GROUPS = [
  {
    id: 'popular',
    label: 'Popular',
    codes: ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'],
  },
  {
    id: 'more',
    label: 'More currencies',
    codes: ['AUD', 'CAD', 'JPY', 'CHF', 'HKD', 'SAR'],
  },
];

const listeners = new Set();

function emitCurrencyChange() {
  listeners.forEach((listener) => listener());
}

export function subscribeCurrency(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isCurrencyCode(value) {
  return Boolean(value && CURRENCIES[value]);
}

export function getCurrencyMeta(code) {
  return CURRENCIES[isCurrencyCode(code) ? code : DEFAULT_CURRENCY];
}

export function readStoredCurrency() {
  try {
    const value = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isCurrencyCode(value)) {
      return value;
    }
  } catch {
    return null;
  }
  return null;
}

export function getCurrency() {
  if (typeof document !== 'undefined') {
    const fromDom = document.documentElement.getAttribute('data-currency');
    if (isCurrencyCode(fromDom)) {
      return fromDom;
    }
  }
  return DEFAULT_CURRENCY;
}

export function applyCurrency(code) {
  const next = isCurrencyCode(code) ? code : DEFAULT_CURRENCY;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-currency', next);
  }
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
  } catch {
    // Persistence is best-effort; the in-document attribute still applies.
  }
  emitCurrencyChange();
  return next;
}

export const CURRENCY_BOOTSTRAP_SCRIPT = `(function(){try{if(location.pathname.indexOf('/admin')===0)return;var k=${JSON.stringify(CURRENCY_STORAGE_KEY)};var c=localStorage.getItem(k);var allowed=${JSON.stringify(CURRENCY_CODES)};if(allowed.indexOf(c)<0)c=${JSON.stringify(DEFAULT_CURRENCY)};document.documentElement.setAttribute('data-currency',c);}catch(e){}})();`;
