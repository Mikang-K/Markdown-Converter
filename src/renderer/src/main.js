import './styles/main.css';
import { FileBar } from './components/FileBar.js';
import { SplitPane } from './components/SplitPane.js';
import { CopyButton } from './components/CopyButton.js';
import { convertMarkdown } from './converter/index.js';

function init() {
  const fileBarEl   = document.getElementById('file-bar');
  const splitPaneEl = document.getElementById('split-pane');
  const copyBarEl   = document.getElementById('copy-bar');

  const splitPane = new SplitPane(splitPaneEl);

  const copyButton = new CopyButton(copyBarEl, {
    getHtml:     () => splitPane.getHtml(),
    getMarkdown: () => splitPane.getMarkdown(),
  });

  const fileBar = new FileBar(fileBarEl, {
    onFileLoad: (markdown) => {
      splitPane.update(markdown, convertMarkdown(markdown));
      copyButton.enable();
    },
  });

  // Design Ref: §5.2 — drag & drop bubbles up from SplitPane as a custom event
  splitPaneEl.addEventListener('fileload', (e) => {
    const { markdown, filename, size } = e.detail;
    splitPane.update(markdown, convertMarkdown(markdown));
    fileBar.updateFileInfo(filename, size);
    copyButton.enable();
  });
}

document.addEventListener('DOMContentLoaded', init);
