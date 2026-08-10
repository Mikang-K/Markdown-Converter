import { clipboard } from 'electron';

export const CLIPBOARD_TARGETS = new Set(['notion', 'onenote']);
export const MAX_CLIPBOARD_BYTES = 10 * 1024 * 1024;

export function normalizeClipboardPayload(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const { html, text, target } = payload;
  if (!CLIPBOARD_TARGETS.has(target)) return null;
  if (typeof html !== 'string' || typeof text !== 'string' || !html.trim()) return null;

  const totalBytes = Buffer.byteLength(html, 'utf8') + Buffer.byteLength(text, 'utf8');
  if (totalBytes > MAX_CLIPBOARD_BYTES) return null;

  return { html, text, target, totalBytes };
}

export function write(html, text) {
  clipboard.write({ html, text });
  return { success: true };
}

export function writePayload(payload) {
  const normalized = normalizeClipboardPayload(payload);
  if (!normalized) return { success: false };
  return write(normalized.html, normalized.text);
}
