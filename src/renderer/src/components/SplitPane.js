const ALLOWED_EXTENSIONS = ['md', 'markdown'];

export class SplitPane {
  constructor(container) {
    this.container = container;
    this._markdown = '';
    this._html = '';
    this._render();
    this._bindDragDrop();
  }

  _render() {
    this.container.innerHTML = `
      <div class="split-pane" id="split-pane-inner">
        <div class="source-pane">
          <div class="pane-header">원본 마크다운</div>
          <pre class="source-content" id="source-content"><span class="empty-hint">파일을 열면 여기에 마크다운이 표시됩니다</span></pre>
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

  update(markdown, html) {
    this._markdown = markdown;
    this._html = html;
    const sourceEl = this.container.querySelector('#source-content');
    const previewEl = this.container.querySelector('#preview-content');
    sourceEl.textContent = markdown;
    previewEl.innerHTML = html;
  }

  getHtml() { return this._html; }
  getMarkdown() { return this._markdown; }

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

      const file = e.dataTransfer?.files[0];
      if (!file) return;

      const ext = file.name.split('.').pop().toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        this._showToast('마크다운 파일(.md)만 지원합니다', 'error');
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

  _showToast(message, type = 'error') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
}
