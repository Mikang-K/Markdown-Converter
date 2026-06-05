// Design Ref: §3.7 — maps each markdown token to Notion-compatible HTML
// Notion reads text/html from clipboard and converts these tags to its own block types
// Note: marked v9.x uses positional arguments, not destructured objects
const SAFE_DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const UNSAFE_PROTOCOL = /^[a-z][a-z\d+.-]*:/i;

function escapeAttribute(value = '') {
  return String(value)
    .replace(/&(?!(?:#\d+|#x[a-f\d]+|[a-z][a-z\d]+);)/gi, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeImageHref(href) {
  if (typeof href !== 'string') return false;

  const trimmed = href.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (SAFE_DATA_IMAGE.test(trimmed)) return true;
  if (trimmed.startsWith('//')) return false;

  return !UNSAFE_PROTOCOL.test(trimmed);
}

export function createNotionRenderer({
  imageMode = 'render',
  resolveImageHref = () => null,
} = {}) {
  return {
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

  image(href, title, text) {
    if (imageMode === 'omit') return '';

    const resolvedHref = resolveImageHref(href) || href;
    if (!isSafeImageHref(resolvedHref)) return '';

    const titleAttribute = title ? ` title="${escapeAttribute(title)}"` : '';
    return `<img src="${escapeAttribute(resolvedHref.trim())}" alt="${escapeAttribute(text)}"${titleAttribute}>\n`;
  },
  };
}

export const notionRenderer = createNotionRenderer();
