import { clipboard } from 'electron';

// Design Ref: §3.4 — clipboard.write({html}) sets text/html MIME type
// Notion reads text/html first, converting it to blocks instead of a code block
export function write(html, text) {
  clipboard.write({ html, text });
  return { success: true };
}
