import {
  escapeAttribute,
  escapeHtml,
  isSafeImageHref,
  isSafeLinkHref,
  isPortableImageHref,
} from './htmlSafety.js';

export function createHtmlRenderer({
  imageMode = 'render',
  imageHrefMode = 'safe',
  resolveImageHref = () => null,
  linkMode = 'passthrough',
  oneNoteStyles = false,
} = {}) {
  return {
    html(html) {
      return escapeHtml(html);
    },

    heading(text, level) {
      return `<h${level}>${text}</h${level}>\n`;
    },

    code(code, infostring) {
      const language = (infostring || '').match(/^\S*/)?.[0] || '';
      const className = ` class="language-${escapeAttribute(language)}"`;
      const style = oneNoteStyles
        ? ' style="font-family:Consolas,monospace;white-space:pre-wrap"'
        : '';
      return `<pre${style}><code${className}>${escapeHtml(code)}</code></pre>\n`;
    },

    codespan(text) {
      const style = oneNoteStyles ? ' style="font-family:Consolas,monospace"' : '';
      return `<code${style}>${text}</code>`;
    },

    blockquote(quote) {
      const style = oneNoteStyles
        ? ' style="margin:0.5em 0 0.5em 1em;padding-left:1em;border-left:3px solid #a0a0a0"'
        : '';
      return `<blockquote${style}>${quote}</blockquote>\n`;
    },

    list(body, ordered, start) {
      const tag = ordered ? 'ol' : 'ul';
      const startAttribute = ordered && Number.isInteger(start) && start !== 1
        ? ` start="${start}"`
        : '';
      const style = oneNoteStyles
        ? ' style="margin:0.25em 0;padding-left:2em"'
        : '';
      return `<${tag}${startAttribute}${style}>${body}</${tag}>\n`;
    },

    listitem(text) {
      const normalizedText = oneNoteStyles
        ? text.replace(
          /^<input(?=[^>]*type="checkbox")(?=[^>]*checked="")[^>]*>\s*/i,
          '☑ ',
        ).replace(
          /^<input(?=[^>]*type="checkbox")[^>]*>\s*/i,
          '☐ ',
        )
        : text;
      const style = oneNoteStyles ? ' style="margin:0.1em 0"' : '';
      return `<li${style}>${normalizedText}</li>\n`;
    },

    paragraph(text) {
      const style = oneNoteStyles ? ' style="margin:0.35em 0"' : '';
      return `<p${style}>${text}</p>\n`;
    },

    hr() {
      return '<hr>\n';
    },

    table(header, body) {
      const thead = `<thead>${header}</thead>`;
      const tbody = body ? `<tbody>${body}</tbody>` : '';
      const style = oneNoteStyles
        ? ' style="border-collapse:collapse;margin:0.5em 0" border="1" cellpadding="6"'
        : '';
      return `<table${style}>${thead}${tbody}</table>\n`;
    },

    strong(text) {
      return `<strong>${text}</strong>`;
    },

    em(text) {
      return `<em>${text}</em>`;
    },

    del(text) {
      return oneNoteStyles
        ? `<span style="text-decoration:line-through">${text}</span>`
        : `<s>${text}</s>`;
    },

    link(href, title, text) {
      if (linkMode === 'safe' && !isSafeLinkHref(href)) return text;
      const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : '';
      return `<a href="${escapeAttribute(href)}"${titleAttribute}>${text}</a>`;
    },

    image(href, title, text) {
      if (imageMode === 'omit') return '';

      const resolvedHref = resolveImageHref(href) || href;
      const isAllowed = imageHrefMode === 'portable'
        ? isPortableImageHref(resolvedHref)
        : isSafeImageHref(resolvedHref);
      if (!isAllowed) return '';

      const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : '';
      return `<img src="${escapeAttribute(resolvedHref.trim())}" alt="${escapeAttribute(text)}"${titleAttribute}>\n`;
    },
  };
}
