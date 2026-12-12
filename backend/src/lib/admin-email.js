const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

export const ADMIN_EMAIL_DOMAIN_ERROR =
  'Administrator invitations must use a Gmail address (gmail.com or googlemail.com).';

export function normalizeAdminEmail(value) {
  if (value === null || value === undefined) {
    return { ok: false, error: 'Enter an email address.' };
  }

  const email = String(value).trim().toLowerCase();
  if (!email) {
    return { ok: false, error: 'Enter an email address.' };
  }
  if (email.length > 255 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }

  const at = email.lastIndexOf('@');
  const domain = at >= 0 ? email.slice(at + 1) : '';
  if (!ALLOWED_DOMAINS.has(domain)) {
    return { ok: false, error: ADMIN_EMAIL_DOMAIN_ERROR };
  }

  return { ok: true, email };
}

export default {
  ADMIN_EMAIL_DOMAIN_ERROR,
  normalizeAdminEmail,
};
