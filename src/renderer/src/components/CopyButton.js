export class CopyButton {
  constructor(container, { target, label, getHtml, getText }) {
    this.container = container;
    this.target = target;
    this.label = label;
    this.getHtml = getHtml;
    this.getText = getText;
    this._state = 'idle';
    this._enabled = false;
    this._resetTimer = null;
    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = `
      <button class="btn btn-copy btn-${this.target}" disabled>${this.label}</button>
      <span class="action-feedback"></span>
    `;
  }

  _bindEvents() {
    this.container.querySelector('button').addEventListener('click', async () => {
      if (this._state === 'copying') return;

      const html = this.getHtml();
      const text = this.getText();
      if (!html) return;

      window.clearTimeout(this._resetTimer);
      this._setState('copying');
      try {
        const result = await window.api.writeClipboard({ html, text, target: this.target });
        this._setState(result.success ? 'success' : 'error');
      } catch {
        this._setState('error');
      }
      this._resetTimer = window.setTimeout(() => this._setState('idle'), 2000);
    });
  }

  _setState(state) {
    this._state = state;
    const config = {
      idle: { label: this.label, feedback: '', cls: '' },
      copying: { label: '복사 중...', feedback: '', cls: 'loading' },
      success: { label: this.label, feedback: '복사 완료', cls: 'success' },
      error: { label: this.label, feedback: '복사 실패', cls: 'error' },
    }[state];
    const button = this.container.querySelector('button');
    const feedback = this.container.querySelector('.action-feedback');
    button.textContent = config.label;
    button.className = `btn btn-copy btn-${this.target}${config.cls ? ' btn-' + config.cls : ''}`;
    button.disabled = !this._enabled || state === 'copying';
    feedback.textContent = config.feedback;
  }

  enable() {
    this._enabled = true;
    this.container.querySelector('button').disabled = this._state === 'copying';
  }

  disable() {
    this._enabled = false;
    this.container.querySelector('button').disabled = true;
  }
}
