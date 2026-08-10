import { beforeEach, describe, expect, it, vi } from 'vitest';

const clipboardWrite = vi.fn();

vi.mock('electron', () => ({
  clipboard: { write: clipboardWrite },
}));

const {
  MAX_CLIPBOARD_BYTES,
  normalizeClipboardPayload,
  writePayload,
} = await import('../../src/main/clipboardManager.js');

describe('clipboardManager', () => {
  beforeEach(() => clipboardWrite.mockClear());

  it('writes validated OneNote HTML and text together', () => {
    const result = writePayload({
      target: 'onenote',
      html: '<h1>Title</h1>',
      text: '# Title',
    });

    expect(result).toEqual({ success: true });
    expect(clipboardWrite).toHaveBeenCalledWith({
      html: '<h1>Title</h1>',
      text: '# Title',
    });
  });

  it('accepts the existing Notion target', () => {
    expect(normalizeClipboardPayload({
      target: 'notion',
      html: '<p>Text</p>',
      text: 'Text',
    })).toEqual(expect.objectContaining({ target: 'notion' }));
  });

  it('rejects unknown targets and malformed payloads', () => {
    expect(writePayload({ target: 'other', html: '<p>x</p>', text: 'x' })).toEqual({ success: false });
    expect(writePayload({ target: 'onenote', html: '', text: 'x' })).toEqual({ success: false });
    expect(writePayload(null)).toEqual({ success: false });
    expect(clipboardWrite).not.toHaveBeenCalled();
  });

  it('rejects payloads over the byte limit', () => {
    const result = writePayload({
      target: 'onenote',
      html: `<p>${'x'.repeat(MAX_CLIPBOARD_BYTES)}</p>`,
      text: 'x',
    });

    expect(result).toEqual({ success: false });
    expect(clipboardWrite).not.toHaveBeenCalled();
  });
});
