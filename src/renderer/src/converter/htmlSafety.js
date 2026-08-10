const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const UNSAFE_PROTOCOL = /^[a-z][a-z\d+.-]*:/i;
const SAFE_LINK_PROTOCOL = /^(?:https?:|mailto:)/i;

export function escapeAttribute(value = '') {
  return String(value)
    .replace(/&(?!(?:#\d+|#x[a-f\d]+|[a-z][a-z\d]+);)/gi, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function isSafeImageHref(href) {
  if (typeof href !== 'string') return false;

  const trimmed = href.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (SAFE_DATA_IMAGE.test(trimmed)) return true;
  if (trimmed.startsWith('//')) return false;

  return !UNSAFE_PROTOCOL.test(trimmed);
}

export function isPortableImageHref(href) {
  if (!isSafeImageHref(href)) return false;
  const trimmed = href.trim();
  return /^https:\/\//i.test(trimmed) || SAFE_DATA_IMAGE.test(trimmed);
}

export function isSafeLinkHref(href) {
  if (typeof href !== 'string') return false;

  const trimmed = href.trim();
  return Boolean(trimmed)
    && !/[\u0000-\u001f\u007f]/.test(trimmed)
    && SAFE_LINK_PROTOCOL.test(trimmed);
}
