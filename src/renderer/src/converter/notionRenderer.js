// Design Ref: §3.7 — maps each markdown token to Notion-compatible HTML
// Notion reads text/html from clipboard and converts these tags to its own block types
// Note: marked v9.x uses positional arguments, not destructured objects
export const notionRenderer = {
  heading(text, level) {
    return `<h${level}>${text}</h${level}>\n`;
  },

  // Plan SC: code blocks must preserve language metadata for Notion's code block
  code(code, infostring) {
    const language = (infostring || '').match(/^\S*/)?.[0] || '';
    const escaped = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<pre><code class="language-${language}">${escaped}</code></pre>\n`;
  },

  codespan(text) {
    return `<code>${text}</code>`;
  },

  blockquote(quote) {
    return `<blockquote>${quote}</blockquote>\n`;
  },

  list(body, ordered) {
    const tag = ordered ? 'ol' : 'ul';
    return `<${tag}>${body}</${tag}>\n`;
  },

  listitem(text) {
    return `<li>${text}</li>\n`;
  },

  paragraph(text) {
    return `<p>${text}</p>\n`;
  },

  hr() {
    return '<hr>\n';
  },

  table(header, body) {
    const thead = `<thead><tr>${header}</tr></thead>`;
    const tbody = body ? `<tbody>${body}</tbody>` : '';
    return `<table>${thead}${tbody}</table>\n`;
  },

  strong(text) {
    return `<strong>${text}</strong>`;
  },

  em(text) {
    return `<em>${text}</em>`;
  },

  del(text) {
    return `<s>${text}</s>`;
  },

  link(href, title, text) {
    return `<a href="${href}">${text}</a>`;
  },
};
