export class FileBar {
  constructor(container, { onFileLoad, onImageUrlInsert = () => {} }) {
    this.container = container;
    this.onFileLoad = onFileLoad;
    this.onImageUrlInsert = onImageUrlInsert;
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
    const imageButton = document.createElement('button');
    imageButton.id = 'insert-image-btn';
    imageButton.className = 'btn btn-secondary';
    imageButton.textContent = 'Insert image URL';
    this.container.querySelector('#file-info').before(imageButton);

    const imageForm = document.createElement('form');
    imageForm.className = 'image-url-form';
    imageForm.hidden = true;
    imageForm.innerHTML = `
      <input id="image-url-input" class="image-url-input" type="url" placeholder="https://example.com/image.png" required>
      <input id="image-alt-input" class="image-alt-input" type="text" placeholder="Alt text" value="image">
      <button class="btn btn-primary" type="submit">Insert</button>
      <button id="cancel-image-url-btn" class="btn btn-secondary" type="button">Cancel</button>
    `;
    imageButton.after(imageForm);

    this.container.querySelector('#open-btn').addEventListener('click', async () => {
      const result = await window.api.openFile();
      if (!result) return;
      if (result.error) {
        this._showError(`파일을 읽을 수 없습니다: ${result.error}`);
        return;
      }
      this.onFileLoad(result);
    });

    imageButton.addEventListener('click', () => {
      imageForm.hidden = !imageForm.hidden;
      if (!imageForm.hidden) {
        imageForm.querySelector('#image-url-input').focus();
      }
    });

    imageForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const urlInput = imageForm.querySelector('#image-url-input');
      const altInput = imageForm.querySelector('#image-alt-input');
      this.onImageUrlInsert({ url: urlInput.value, alt: altInput.value || 'image' });
      urlInput.value = '';
      altInput.value = 'image';
      imageForm.hidden = true;
    });

    imageForm.querySelector('#cancel-image-url-btn').addEventListener('click', () => {
      imageForm.hidden = true;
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
