const STATE = {
  idle:    { label: '📋 Notion에 복사', feedback: '',            cls: '' },
  copying: { label: '복사 중...',        feedback: '',            cls: 'loading' },
  success: { label: '📋 Notion에 복사', feedback: '✅ 복사됨!',  cls: 'success' },
  error:   { label: '📋 Notion에 복사', feedback: '❌ 복사 실패', cls: 'error' },
};

export class CopyButton {
  constructor(container, { getHtml, getMarkdown }) {
    this.container = container;
    this.getHtml = getHtml;
    this.getMarkdown = getMarkdown;
    this._state = 'idle';
    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = `
      <div class="copy-bar">
        <button id="copy-btn" class="btn btn-copy" disabled>📋 Notion에 복사</button>
        <span id="copy-feedback" class="copy-feedback"></span>
      </div>
    `;
  }

  _bindEvents() {
    this.container.querySelector('#copy-btn').addEventListener('click', async () => {
      if (this._state === 'copying') return;

      const html = this.getHtml();
      const text = this.getMarkdown();
      if (!html) return;

      this._setState('copying');
      try {
        const result = await window.api.copyHtml(html, text);
        this._setState(result.success ? 'success' : 'error');
      } catch {
        this._setState('error');
      }
      setTimeout(() => this._setState('idle'), 2000);
    });
  }

  _setState(state) {
    this._state = state;
    const s = STATE[state];
    const btn = this.container.querySelector('#copy-btn');
    const feedback = this.container.querySelector('#copy-feedback');
    btn.textContent = s.label;
    btn.className = `btn btn-copy${s.cls ? ' btn-' + s.cls : ''}`;
    feedback.textContent = s.feedback;
  }

  enable()  { this.container.querySelector('#copy-btn').disabled = false; }
  disable() { this.container.querySelector('#copy-btn').disabled = true; }
}
