import { Marked } from 'marked';
import { createNotionRenderer } from './notionRenderer.js';
import { createOneNoteRenderer } from './oneNoteRenderer.js';

function parseMarkdown(markdown, renderer) {
  if (!markdown || !markdown.trim()) return '';
  try {
    const parser = new Marked({ renderer });
    return parser.parse(markdown);
  } catch (err) {
    console.error('Markdown conversion error:', err);
    return '<p style="color:#e35b5b">변환 중 오류가 발생했습니다.</p>';
  }
}

export function convertMarkdown(markdown, options = {}) {
  return parseMarkdown(markdown, createNotionRenderer(options));
}

export function convertForPreview(markdown, options = {}) {
  return parseMarkdown(markdown, createNotionRenderer(options));
}

export function convertForNotion(markdown, options = {}) {
  return parseMarkdown(markdown, createNotionRenderer({ ...options, imageMode: 'omit' }));
}

export function convertForOneNote(markdown, options = {}) {
  return parseMarkdown(markdown, createOneNoteRenderer(options));
}

export function stripMarkdownImages(markdown) {
  if (typeof markdown !== 'string') return '';

  return markdown
    .replace(/!\[[^\]\r\n]*\]\([^\r\n)]*\)/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
