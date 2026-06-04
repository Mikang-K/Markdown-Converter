import { basename } from 'node:path';
import { writeFile } from 'node:fs/promises';

const DEFAULT_PDF_NAME = 'markdown-document.pdf';
const MAX_FILENAME_LENGTH = 120;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function normalizeSuggestedPdfName(suggestedName) {
  if (typeof suggestedName !== 'string') return DEFAULT_PDF_NAME;

  const filename = suggestedName.trim().split(/[\\/]/).pop() || '';
  const stem = filename
    .replace(/\.(markdown|md|pdf)$/i, '')
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, '-')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, MAX_FILENAME_LENGTH);

  if (!stem || WINDOWS_RESERVED_NAME.test(stem.split('.')[0])) return DEFAULT_PDF_NAME;
  return `${stem}.pdf`;
}

export async function exportPdf({
  webContents,
  suggestedName,
  showSaveDialog,
  writePdf = writeFile,
  logger = console,
}) {
  if (!webContents || webContents.isDestroyed?.()) {
    return { status: 'failed' };
  }

  const defaultPath = normalizeSuggestedPdfName(suggestedName);

  try {
    const { canceled, filePath } = await showSaveDialog({
      title: 'PDF로 저장',
      defaultPath,
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
      properties: ['showOverwriteConfirmation'],
    });

    if (canceled || !filePath) return { status: 'canceled' };

    const pdfBuffer = await webContents.printToPDF({
      pageSize: 'A4',
      landscape: false,
      printBackground: true,
      displayHeaderFooter: false,
      preferCSSPageSize: true,
    });

    await writePdf(filePath, pdfBuffer);
    return { status: 'saved', filename: basename(filePath) };
  } catch (error) {
    logger.error('PDF export failed:', error);
    return { status: 'failed' };
  }
}
