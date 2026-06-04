import { describe, expect, it, vi } from 'vitest';
import { exportPdf, normalizeSuggestedPdfName } from '../../src/main/pdfExporter.js';

function createWebContents() {
  return {
    isDestroyed: vi.fn(() => false),
    printToPDF: vi.fn(async () => Buffer.from('pdf')),
  };
}

describe('normalizeSuggestedPdfName', () => {
  it('converts markdown file extensions to pdf', () => {
    expect(normalizeSuggestedPdfName('guide.md')).toBe('guide.pdf');
    expect(normalizeSuggestedPdfName('guide.markdown')).toBe('guide.pdf');
  });

  it('removes path segments and unsafe Windows characters', () => {
    expect(normalizeSuggestedPdfName('C:\\docs\\release:<notes>.md')).toBe('release--notes-.pdf');
  });

  it('uses the default name for empty and reserved names', () => {
    expect(normalizeSuggestedPdfName('')).toBe('markdown-document.pdf');
    expect(normalizeSuggestedPdfName('CON.md')).toBe('markdown-document.pdf');
    expect(normalizeSuggestedPdfName('CON.txt')).toBe('markdown-document.pdf');
  });
});

describe('exportPdf', () => {
  it('returns canceled without printing when the dialog is canceled', async () => {
    const webContents = createWebContents();
    const writePdf = vi.fn();

    const result = await exportPdf({
      webContents,
      suggestedName: 'guide.md',
      showSaveDialog: vi.fn(async () => ({ canceled: true })),
      writePdf,
    });

    expect(result).toEqual({ status: 'canceled' });
    expect(webContents.printToPDF).not.toHaveBeenCalled();
    expect(writePdf).not.toHaveBeenCalled();
  });

  it('prints A4 with backgrounds and writes the selected file', async () => {
    const webContents = createWebContents();
    const showSaveDialog = vi.fn(async () => ({
      canceled: false,
      filePath: 'D:\\exports\\guide.pdf',
    }));
    const writePdf = vi.fn(async () => {});

    const result = await exportPdf({
      webContents,
      suggestedName: 'guide.md',
      showSaveDialog,
      writePdf,
    });

    expect(showSaveDialog).toHaveBeenCalledWith(expect.objectContaining({
      defaultPath: 'guide.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    }));
    expect(webContents.printToPDF).toHaveBeenCalledWith(expect.objectContaining({
      pageSize: 'A4',
      landscape: false,
      printBackground: true,
      preferCSSPageSize: true,
    }));
    expect(writePdf).toHaveBeenCalledWith('D:\\exports\\guide.pdf', Buffer.from('pdf'));
    expect(result).toEqual({ status: 'saved', filename: 'guide.pdf' });
  });

  it('returns failed and does not write when PDF generation fails', async () => {
    const webContents = createWebContents();
    webContents.printToPDF.mockRejectedValue(new Error('print failed'));
    const writePdf = vi.fn();
    const logger = { error: vi.fn() };

    const result = await exportPdf({
      webContents,
      suggestedName: 'guide.md',
      showSaveDialog: vi.fn(async () => ({ canceled: false, filePath: 'guide.pdf' })),
      writePdf,
      logger,
    });

    expect(result).toEqual({ status: 'failed' });
    expect(writePdf).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('returns failed when writing the PDF fails', async () => {
    const logger = { error: vi.fn() };

    const result = await exportPdf({
      webContents: createWebContents(),
      suggestedName: 'guide.md',
      showSaveDialog: vi.fn(async () => ({ canceled: false, filePath: 'guide.pdf' })),
      writePdf: vi.fn(async () => { throw new Error('write failed'); }),
      logger,
    });

    expect(result).toEqual({ status: 'failed' });
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('returns failed for destroyed web contents', async () => {
    const webContents = createWebContents();
    webContents.isDestroyed.mockReturnValue(true);
    const showSaveDialog = vi.fn();

    const result = await exportPdf({ webContents, suggestedName: 'guide.md', showSaveDialog });

    expect(result).toEqual({ status: 'failed' });
    expect(showSaveDialog).not.toHaveBeenCalled();
  });
});
