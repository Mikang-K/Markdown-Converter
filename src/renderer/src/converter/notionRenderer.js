import { createHtmlRenderer } from './htmlRenderer.js';

// Notion reads text/html from the clipboard and maps these semantic tags to blocks.
export function createNotionRenderer(options = {}) {
  return createHtmlRenderer(options);
}

export const notionRenderer = createNotionRenderer();
