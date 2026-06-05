const ALLOWED_MARKDOWN_EXTENSIONS = ['md', 'markdown'];
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const INPUT_DEBOUNCE_MS = 120;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_REF_PREFIX = 'mdc-image:';

function sanitizeMarkdownAlt(text) {
  return String(text || 'image')
    .replace(/\.[^.]+$/, '')
    .replace(/[\r\n[\]]+/g, ' ')
    .trim() || 'image';
}

function isSupportedImageFile(file) {
  return ALLOWED_IMAGE_TYPES.includes(file.type);
}

export class SplitPane {
  constructor(container) {
    this.container = container;
    this._markdown = '';
    this._html = '';
    this._inputTimer = null;
    this._imageAssets = new Map();
    this._imageAssetCounter = 0;
    this._render();
    this._bindInput();
    this._bindDragDrop();
  }

  _render() {
    this.container.innerHTML = `
      <div class="split-pane" id="split-pane-inner">
        <div class="source-pane">
          <div class="pane-header">원본 마크다운</div>
          <textarea
            class="source-content source-input"
            id="source-content"
            spellcheck="false"
            placeholder="마크다운을 붙여넣거나 입력하세요. 파일을 드래그해도 됩니다."
          ></textarea>
        </div>
        <div class="divider"></div>
        <div class="preview-pane">
          <div class="pane-header">변환 미리보기 (Notion 스타일)</div>
          <div class="preview-content" id="preview-content">
            <div class="empty-hint">Notion 블록으로 변환된 결과가 여기에 표시됩니다</div>
          </div>
        </div>
      </div>
    `;
  }

  update(markdown, html, { syncSource = true } = {}) {
    this._markdown = markdown;
    this._html = html;

    const sourceEl = this.container.querySelector('#source-content');
    const previewEl = this.container.querySelector('#preview-content');

    if (syncSource && sourceEl.value !== markdown) {
      sourceEl.value = markdown;
    }

    previewEl.innerHTML = html || '<div class="empty-hint">Notion 블록으로 변환된 결과가 여기에 표시됩니다</div>';
  }

  getHtml() { return this._html; }
  getMarkdown() { return this._markdown; }

  clearImageAssets() {
    this._imageAssets.clear();
    this._imageAssetCounter = 0;
  }

  resolveImageHref(href) {
    if (typeof href !== 'string' || !href.startsWith(IMAGE_REF_PREFIX)) return null;
    const asset = this._imageAssets.get(href);
    return asset?.dataUrl || asset?.href || null;
  }

  insertImageUrl(url, alt = 'image') {
    const href = typeof url === 'string' ? url.trim() : '';
    if (!href) return false;

    this._insertImageReference({
      sourceType: 'url',
      href,
      alt,
      filename: href,
    });
    return true;
  }

  insertImageAsset(dataUrl, filename = 'image') {
    this._insertImageReference({
      sourceType: 'file',
      dataUrl,
      filename,
      alt: filename,
    });
  }

  _insertImageReference({
    sourceType,
    href = null,
    dataUrl = null,
    filename = 'image',
    alt = 'image',
  }) {
    const id = `${IMAGE_REF_PREFIX}${Date.now()}-${this._imageAssetCounter += 1}`;
    const markdownAlt = sanitizeMarkdownAlt(alt || filename);

    this._imageAssets.set(id, {
      sourceType,
      href,
      dataUrl,
      filename,
      alt: markdownAlt,
    });
    this.insertMarkdown(`![${markdownAlt}](${id})`);
  }

  insertMarkdown(markdownSnippet) {
    const sourceEl = this.container.querySelector('#source-content');
    const start = sourceEl.selectionStart ?? sourceEl.value.length;
    const end = sourceEl.selectionEnd ?? sourceEl.value.length;
    const before = sourceEl.value.slice(0, start);
    const after = sourceEl.value.slice(end);
    const prefix = before && !before.endsWith('\n') ? '\n' : '';
    const suffix = after && !after.startsWith('\n') ? '\n' : '';
    const insertion = `${prefix}${markdownSnippet}${suffix}`;

    sourceEl.value = `${before}${insertion}${after}`;
    const cursor = before.length + insertion.length;
    sourceEl.focus();
    sourceEl.setSelectionRange(cursor, cursor);
    this._emitMarkdownInput(sourceEl.value);
  }

  _bindInput() {
    const sourceEl = this.container.querySelector('#source-content');

    sourceEl.addEventListener('input', () => {
      window.clearTimeout(this._inputTimer);
      this._inputTimer = window.setTimeout(() => {
        this._emitMarkdownInput(sourceEl.value);
      }, INPUT_DEBOUNCE_MS);
    });

    sourceEl.addEventListener('paste', (e) => {
      const imageFile = Array.from(e.clipboardData?.files || []).find(isSupportedImageFile);
      if (!imageFile) return;

      e.preventDefault();
      this._insertImageFile(imageFile);
    });
  }

  _bindDragDrop() {
    const pane = this.container.querySelector('#split-pane-inner');

    pane.addEventListener('dragover', (e) => {
      e.preventDefault();
      pane.classList.add('drag-over');
    });

    pane.addEventListener('dragleave', (e) => {
      if (!pane.contains(e.relatedTarget)) {
        pane.classList.remove('drag-over');
      }
    });

    pane.addEventListener('drop', (e) => {
      e.preventDefault();
      pane.classList.remove('drag-over');

      const file = e.dataTransfer?.files?.[0];
      if (!file) return;

      if (isSupportedImageFile(file)) {
        this._insertImageFile(file);
        return;
      }

      const ext = file.name.split('.').pop().toLowerCase();
      if (!ALLOWED_MARKDOWN_EXTENSIONS.includes(ext)) {
        this._showToast('마크다운 파일(.md, .markdown)만 지원합니다', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = (ev) => {
        this.container.dispatchEvent(new CustomEvent('fileload', {
          detail: { markdown: ev.target.result, filename: file.name, size: file.size },
          bubbles: true,
        }));
      };
      reader.readAsText(file);
    });
  }

  _emitMarkdownInput(markdown) {
    this.container.dispatchEvent(new CustomEvent('markdowninput', {
      detail: { markdown },
      bubbles: true,
    }));
  }

  _insertImageFile(file) {
    if (file.size > MAX_IMAGE_BYTES) {
      this._showToast('Image files must be 5 MB or smaller.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      this.insertImageAsset(ev.target.result, file.name);
      this._showToast('Image inserted into markdown.', 'info');
    };
    reader.onerror = () => {
      this._showToast('Could not read image file.', 'error');
    };
    reader.readAsDataURL(file);
  }

  _showToast(message, type = 'error') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
}
