import { env } from '../config/env.js';
import { normalizeCertificatePublicNumber } from './certificate-number.js';

const LOOPBACK_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
  '::ffff:127.0.0.1',
]);

function isPrivateIpv4(hostname) {
  const parts = String(hostname || '').split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = parts;
  return a === 10
    || a === 127
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168);
}

export function isDisallowedVerificationHostname(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/\.$/, '');
  if (!host) {
    return true;
  }
  if (LOOPBACK_HOSTS.has(host)) {
    return true;
  }
  if (host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.lan')) {
    return true;
  }
  return isPrivateIpv4(host);
}

export function certificateVerificationOrigin(frontendUrl = env.FRONTEND_URL, options = {}) {
  const nodeEnv = options.nodeEnv ?? env.NODE_ENV;
  try {
    const parsed = new URL(String(frontendUrl || ''));
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname) {
      return null;
    }
    if (nodeEnv === 'production') {
      if (parsed.protocol !== 'https:') {
        return null;
      }
      if (isDisallowedVerificationHostname(parsed.hostname)) {
        return null;
      }
    }
    return `${parsed.protocol}//${parsed.host}`.replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function certificateVerificationUrl(
  publicNumber,
  frontendUrl = env.FRONTEND_URL,
  options = {},
) {
  const origin = certificateVerificationOrigin(frontendUrl, options);
  const number = normalizeCertificatePublicNumber(publicNumber);
  if (!origin || !number) {
    return null;
  }
  return `${origin}/verify/${encodeURIComponent(number)}`;
}

export default {
  isDisallowedVerificationHostname,
  certificateVerificationOrigin,
  certificateVerificationUrl,
};
