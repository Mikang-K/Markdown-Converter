export class FileBar {
  constructor(container, { onFileLoad }) {
    this.container = container;
    this.onFileLoad = onFileLoad;
    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = `
      <div class="file-bar">
        <button id="open-btn" class="btn btn-primary">파일 열기</button>
        <span class="file-info" id="file-info">파일을 열거나 왼쪽에 마크다운을 붙여넣으세요</span>
      </div>
    `;
  }

  _bindEvents() {
    this.container.querySelector('#open-btn').addEventListener('click', async () => {
      const result = await window.api.openFile();
      if (!result) return;
      if (result.error) {
        this._showError(`파일을 읽을 수 없습니다: ${result.error}`);
        return;
      }
      this.onFileLoad(result);
    });
  }

  updateFileInfo(filename, size) {
    const sizeKB = (size / 1024).toFixed(1);
    this.container.querySelector('#file-info').textContent = `${filename} (${sizeKB} KB)`;
  }

  updateTextInfo(charCount, size) {
    const info = this.container.querySelector('#file-info');
    if (charCount === 0) {
      info.textContent = '파일을 열거나 왼쪽에 마크다운을 붙여넣으세요';
      return;
    }

    const sizeKB = (size / 1024).toFixed(1);
    info.textContent = `직접 입력 · ${charCount.toLocaleString()}자 (${sizeKB} KB)`;
  }

  _showError(message) {
    const info = this.container.querySelector('#file-info');
    info.textContent = message;
    info.style.color = '#e35b5b';
    setTimeout(() => { info.style.color = ''; }, 4000);
  }
}
