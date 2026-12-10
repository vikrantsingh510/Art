import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CURRENCIES,
  CURRENCY_BOOTSTRAP_SCRIPT,
  CURRENCY_CODES,
  CURRENCY_GROUPS,
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  getCurrencyMeta,
  isCurrencyCode,
} from '../lib/currency.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('currency catalog lists popular and more codes without fake rates', () => {
  assert.equal(DEFAULT_CURRENCY, 'INR');
  assert.equal(CURRENCY_STORAGE_KEY, 'nz_currency');
  assert.deepEqual(CURRENCY_GROUPS[0].codes, ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD']);
  assert.deepEqual(CURRENCY_GROUPS[1].codes, ['AUD', 'CAD', 'JPY', 'CHF', 'HKD', 'SAR']);
  assert.equal(CURRENCY_GROUPS[0].label, 'Popular');
  assert.equal(CURRENCY_GROUPS[1].label, 'More currencies');
  assert.equal(CURRENCY_CODES.length, 12);
  assert.equal(isCurrencyCode('INR'), true);
  assert.equal(isCurrencyCode('USD'), true);
  assert.equal(isCurrencyCode('XYZ'), false);
  assert.equal(getCurrencyMeta('USD').label, '$ USD');
  assert.equal(getCurrencyMeta('AED').label, 'AED');
  CURRENCY_CODES.forEach((code) => {
    assert.equal('rate' in CURRENCIES[code], false);
    assert.equal('fx' in CURRENCIES[code], false);
  });
});

test('currency selector is a real menu with persistence, not a disabled INR slot', () => {
  const select = read('components/currency-select.js');
  const header = read('components/site-header.js');
  const util = read('components/site-utility-bar.js');
  const layout = read('app/layout.js');
  const store = read('lib/currency.js');
  const money = read('lib/money.js');
  const css = read('app/globals.css');

  assert.match(header, /CurrencySelect variant="mast"/);
  assert.match(util, /CurrencySelect variant="util"/);
  assert.doesNotMatch(header, /disabled/);
  assert.doesNotMatch(util, /disabled/);
  assert.match(select, /createPortal/);
  assert.match(select, /event\.key === 'Escape'/);
  assert.match(select, /pointerdown/);
  assert.match(select, /addEventListener\('scroll', updatePosition/);
  assert.match(select, /applyCurrency/);
  assert.match(select, /aria-haspopup="listbox"/);
  assert.match(select, /CURRENCY_GROUPS/);
  assert.match(store, /localStorage/);
  assert.match(store, /pathname\.indexOf\('\/admin'\)===0/);
  assert.match(layout, /CURRENCY_BOOTSTRAP_SCRIPT/);
  assert.match(CURRENCY_BOOTSTRAP_SCRIPT, /nz_currency/);
  assert.match(css, /\.site-currency-menu/);
  assert.match(css, /\.site-currency-option\.is-selected/);
  assert.match(money, /currency: 'INR'/);
  assert.doesNotMatch(select, /0\.0114|toLocaleString/);
  assert.doesNotMatch(store, /0\.0114/);
});
