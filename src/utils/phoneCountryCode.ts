/**
 * Automatic international country-code phone formatter for Direct Call (tel:) & WhatsApp (wa.me/)
 * Uses employee `nationality` (Iraq -> +964, Lebanon -> +961, etc.) when DB numbers omit country code.
 */

export function resolveCountryCode(nationality?: string | null, branch?: string | null): string {
  const raw = `${nationality || ''} ${branch || ''}`.trim().toLowerCase();
  if (raw.includes('leban') || raw.includes('لبنان')) return '961';
  if (raw.includes('jordan') || raw.includes('أردن') || raw.includes('اردن')) return '962';
  if (raw.includes('syria') || raw.includes('سوري')) return '963';
  if (raw.includes('egypt') || raw.includes('مصر')) return '20';
  if (raw.includes('turk') || raw.includes('ترك')) return '90';
  if (raw.includes('uae') || raw.includes('emirates') || raw.includes('إمارات') || raw.includes('امارات')) return '971';
  if (raw.includes('saudi') || raw.includes('سعود')) return '966';
  // Default: Iraq (+964)
  return '964';
}

export function normalizeInternationalDigits(
  phone?: string | null,
  nationality?: string | null,
  branch?: string | null
): string {
  if (!phone) return '';
  let trimmed = String(phone).trim();
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) return '';

  // Strip international 00 prefix
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Already has a known international country code prefix
  const knownCodes = ['964', '961', '962', '963', '971', '966', '965', '974', '973', '968', '90', '20'];
  const alreadyHasCode =
    hasPlus ||
    knownCodes.some(code => digits.startsWith(code) && digits.length >= code.length + 7);

  if (alreadyHasCode) {
    return digits;
  }

  // Strip local trunk leading zero(s), e.g. 07805881188 -> 7805881188, 03123456 -> 3123456
  digits = digits.replace(/^0+/, '');
  const code = resolveCountryCode(nationality, branch);
  return `${code}${digits}`;
}

export function getWhatsAppHref(
  phone?: string | null,
  nationality?: string | null,
  branch?: string | null
): string {
  const intl = normalizeInternationalDigits(phone, nationality, branch);
  return intl ? `https://wa.me/${intl}` : '#';
}

export function getTelHref(
  phone?: string | null,
  nationality?: string | null,
  branch?: string | null
): string {
  const intl = normalizeInternationalDigits(phone, nationality, branch);
  return intl ? `tel:+${intl}` : '#';
}
