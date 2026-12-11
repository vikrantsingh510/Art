import { env } from '../config/env.js';
import { normalizeCertificatePublicNumber } from './certificate-number.js';

export function certificateVerificationOrigin(frontendUrl = env.FRONTEND_URL) {
  try {
    const parsed = new URL(String(frontendUrl || ''));
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname) {
      return null;
    }
    if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      return null;
    }
    if (env.NODE_ENV === 'production' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return null;
    }
    return `${parsed.protocol}//${parsed.host}`.replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function certificateVerificationUrl(publicNumber, frontendUrl = env.FRONTEND_URL) {
  const origin = certificateVerificationOrigin(frontendUrl);
  const number = normalizeCertificatePublicNumber(publicNumber);
  if (!origin || !number) {
    return null;
  }
  return `${origin}/verify/${encodeURIComponent(number)}`;
}

export default {
  certificateVerificationOrigin,
  certificateVerificationUrl,
};
