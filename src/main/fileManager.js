import { dialog } from 'electron';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

export async function openDialog() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '마크다운 파일 열기',
    filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
    properties: ['openFile'],
  });

  if (canceled || filePaths.length === 0) return null;

  const filePath = filePaths[0];

  try {
    const content = await readFile(filePath, 'utf-8');
    return {
      markdown: content,
      filename: basename(filePath),
      size: Buffer.byteLength(content, 'utf-8'),
    };
  } catch (err) {
    console.error('File read error:', err);
    return { error: err.message };
  }
}
