import { BACKEND_URL } from '@/lib/api/client';

/**
 * Normalizes an Egyptian phone number and builds a wa.me link with optional text.
 */
export function buildWhatsappUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.startsWith('0')
    ? `2${digits}`
    : digits.startsWith('20')
      ? digits
      : `20${digits}`;

  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`;
}

/**
 * Resolves a backend media URL or storage relative filePath into an absolute/usable URL.
 */
export function resolveMediaUrl(
  url?: string | null,
  filePath?: string | null
): string | null {
  if (filePath) {
    return `${BACKEND_URL}/storage/${filePath.replace(/^\/+/, '')}`;
  }
  if (url) {
    return url.startsWith('http')
      ? url
      : `${BACKEND_URL}${url.startsWith('/') ? url : `/${url}`}`;
  }
  return null;
}
