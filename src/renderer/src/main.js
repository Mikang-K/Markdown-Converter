import './styles/main.css';
import { FileBar } from './components/FileBar.js';
import { SplitPane } from './components/SplitPane.js';
import { CopyButton } from './components/CopyButton.js';
import { convertMarkdown } from './converter/index.js';

const encoder = new TextEncoder();

function getByteSize(text) {
  return encoder.encode(text).length;
}

function init() {
  const fileBarEl = document.getElementById('file-bar');
  const splitPaneEl = document.getElementById('split-pane');
  const copyBarEl = document.getElementById('copy-bar');

  const splitPane = new SplitPane(splitPaneEl);

  const copyButton = new CopyButton(copyBarEl, {
    getHtml: () => splitPane.getHtml(),
    getMarkdown: () => splitPane.getMarkdown(),
  });

  const loadMarkdown = (markdown, source = {}) => {
    const html = convertMarkdown(markdown);
    splitPane.update(markdown, html, { syncSource: source.syncSource !== false });

    if (html) {
      copyButton.enable();
    } else {
      copyButton.disable();
    }

    if (source.type === 'file') {
      fileBar.updateFileInfo(source.filename, source.size);
      return;
    }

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
