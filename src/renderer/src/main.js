import './styles/main.css';
import { FileBar } from './components/FileBar.js';
import { SplitPane } from './components/SplitPane.js';
import { CopyButton } from './components/CopyButton.js';
import { PdfButton } from './components/PdfButton.js';
import { convertMarkdown } from './converter/index.js';

const encoder = new TextEncoder();
const DEFAULT_PDF_NAME = 'markdown-document.pdf';

function getByteSize(text) {
  return encoder.encode(text).length;
}

function init() {
  const fileBarEl = document.getElementById('file-bar');
  const splitPaneEl = document.getElementById('split-pane');
  const copyBarEl = document.getElementById('copy-bar');
  let suggestedPdfName = DEFAULT_PDF_NAME;

  const splitPane = new SplitPane(splitPaneEl);

  copyBarEl.innerHTML = `
    <div class="copy-bar">
      <div id="copy-action" class="action-control"></div>
      <div id="pdf-action" class="action-control"></div>
    </div>
  `;

  const copyButton = new CopyButton(copyBarEl.querySelector('#copy-action'), {
    getHtml: () => splitPane.getHtml(),
    getMarkdown: () => splitPane.getMarkdown(),
  });

  const pdfButton = new PdfButton(copyBarEl.querySelector('#pdf-action'), {
    getHtml: () => splitPane.getHtml(),
    getSuggestedName: () => suggestedPdfName,
  });

  const loadMarkdown = (markdown, source = {}) => {
    const html = convertMarkdown(markdown);
    splitPane.update(markdown, html, { syncSource: source.syncSource !== false });

    if (html) {
      copyButton.enable();
      pdfButton.enable();
    } else {
      copyButton.disable();
      pdfButton.disable();
    }

    if (source.type === 'file') {
      suggestedPdfName = source.filename || DEFAULT_PDF_NAME;
      fileBar.updateFileInfo(source.filename, source.size);
      return;
    }

    suggestedPdfName = DEFAULT_PDF_NAME;
    fileBar.updateTextInfo(markdown.length, getByteSize(markdown));
  };

  const fileBar = new FileBar(fileBarEl, {
    onFileLoad: ({ markdown, filename, size }) => {
      loadMarkdown(markdown, { type: 'file', filename, size });
    },
  });

  // Design Ref: §5.2 — drag & drop bubbles up from SplitPane as a custom event
  splitPaneEl.addEventListener('fileload', (e) => {
    const { markdown, filename, size } = e.detail;
    loadMarkdown(markdown, { type: 'file', filename, size });
  });

  splitPaneEl.addEventListener('markdowninput', (e) => {
    loadMarkdown(e.detail.markdown, { type: 'text', syncSource: false });
  });
}

document.addEventListener('DOMContentLoaded', init);
