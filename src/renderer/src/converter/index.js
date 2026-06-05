import { marked } from 'marked';
import { createNotionRenderer } from './notionRenderer.js';

export function convertMarkdown(markdown, options = {}) {
  if (!markdown || !markdown.trim()) return '';
  try {
    marked.use({ renderer: createNotionRenderer(options) });
    return marked.parse(markdown);
  } catch (err) {
    console.error('Markdown conversion error:', err);
    return `<p style="color:#e35b5b">변환 중 오류가 발생했습니다: ${err.message}</p>`;
  }
}

export function stripMarkdownImages(markdown) {
  if (typeof markdown !== 'string') return '';

  return markdown
    .replace(/!\[[^\]\r\n]*\]\([^\r\n)]*\)/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
