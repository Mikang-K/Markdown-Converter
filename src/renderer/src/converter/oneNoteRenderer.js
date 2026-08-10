import { createHtmlRenderer } from './htmlRenderer.js';

// OneNote preserves simple semantic HTML most reliably. Keep styling inline and minimal.
export function createOneNoteRenderer(options = {}) {
  return createHtmlRenderer({
    ...options,
    imageHrefMode: 'portable',
    linkMode: 'safe',
    oneNoteStyles: true,
  });
}
