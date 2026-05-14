import { marked } from 'marked';
import { notionRenderer } from './notionRenderer.js';

marked.use({ renderer: notionRenderer });

export function convertMarkdown(markdown) {
  if (!markdown || !markdown.trim()) return '';
  try {
    return marked.parse(markdown);
  } catch (err) {
    console.error('Markdown conversion error:', err);
    return `<p style="color:#e35b5b">변환 중 오류가 발생했습니다: ${err.message}</p>`;
  }
}
