const STATE = {
  idle: { label: 'PDF로 저장', feedback: '', cls: '' },
  exporting: { label: 'PDF 생성 중...', feedback: '', cls: 'loading' },
  success: { label: 'PDF로 저장', feedback: 'PDF 저장 완료', cls: 'success' },
  error: { label: 'PDF로 저장', feedback: 'PDF 저장 실패', cls: 'error' },
};

export class PdfButton {
  constructor(container, { getHtml, getSuggestedName }) {
    this.container = container;
    this.getHtml = getHtml;
    this.getSuggestedName = getSuggestedName;
    this._state = 'idle';
    this._enabled = false;
    this._resetTimer = null;
    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = `
      <button id="pdf-btn" class="btn btn-pdf" disabled>PDF로 저장</button>
      <span id="pdf-feedback" class="action-feedback"></span>
    `;
  }

  _bindEvents() {
    this.container.querySelector('#pdf-btn').addEventListener('click', async () => {
      if (this._state === 'exporting' || !this.getHtml()) return;

      window.clearTimeout(this._resetTimer);
      this._setState('exporting');

      try {
        const result = await window.api.exportPdf(this.getSuggestedName());
        if (result.status === 'canceled') {
          this._setState('idle');
          return;
        }

        if (result.status === 'saved') {
          this._setState('success', `${result.filename} 저장 완료`);
        } else {
          this._setState('error');
        }
      } catch {
        this._setState('error');
      }

      this._resetTimer = window.setTimeout(() => this._setState('idle'), 3000);
    });
  }

  _setState(state, feedbackText) {
    this._state = state;
    const config = STATE[state];
    const button = this.container.querySelector('#pdf-btn');
    const feedback = this.container.querySelector('#pdf-feedback');

    button.textContent = config.label;
    button.className = `btn btn-pdf${config.cls ? ' btn-' + config.cls : ''}`;
    button.disabled = !this._enabled || state === 'exporting';
    feedback.textContent = feedbackText ?? config.feedback;
  }

  enable() {
    this._enabled = true;
    this.container.querySelector('#pdf-btn').disabled = this._state === 'exporting';
  }

  disable() {
    this._enabled = false;
    this.container.querySelector('#pdf-btn').disabled = true;
  }
}
