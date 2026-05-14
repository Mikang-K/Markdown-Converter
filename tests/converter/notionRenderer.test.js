import { describe, it, expect } from 'vitest';
import { convertMarkdown } from '../../src/renderer/src/converter/index.js';

describe('convertMarkdown — notionRenderer', () => {
  describe('Headings', () => {
    it('converts H1', () => {
      expect(convertMarkdown('# 제목')).toContain('<h1>제목</h1>');
    });
    it('converts H2', () => {
      expect(convertMarkdown('## 소제목')).toContain('<h2>소제목</h2>');
    });
    it('converts H3', () => {
      expect(convertMarkdown('### 소소제목')).toContain('<h3>소소제목</h3>');
    });
  });

  describe('Lists', () => {
    it('converts unordered list', () => {
      const result = convertMarkdown('- 항목 1\n- 항목 2');
      expect(result).toContain('<ul>');
      expect(result).toContain('<li>항목 1</li>');
      expect(result).toContain('<li>항목 2</li>');
    });
    it('converts ordered list', () => {
      const result = convertMarkdown('1. 첫째\n2. 둘째');
      expect(result).toContain('<ol>');
      expect(result).toContain('<li>첫째</li>');
    });
  });

  describe('Code', () => {
    it('converts code block with language class', () => {
      const result = convertMarkdown('```python\nprint(1)\n```');
      expect(result).toContain('<pre><code class="language-python">');
      expect(result).toContain('print(1)');
    });
    it('converts code block without language', () => {
      const result = convertMarkdown('```\nhello\n```');
      expect(result).toContain('<pre><code class="language-">');
    });
    it('converts inline code', () => {
      expect(convertMarkdown('Use `const` keyword')).toContain('<code>const</code>');
    });
    it('escapes HTML in code blocks (XSS prevention)', () => {
      const result = convertMarkdown('```\n<script>alert()</script>\n```');
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });
    it('escapes & in code blocks', () => {
      const result = convertMarkdown('```\na && b\n```');
      expect(result).toContain('&amp;&amp;');
    });
  });

  describe('Block elements', () => {
    it('converts blockquote', () => {
      expect(convertMarkdown('> 인용 텍스트')).toContain('<blockquote>');
    });
    it('converts horizontal rule', () => {
      expect(convertMarkdown('---')).toContain('<hr>');
    });
    it('converts paragraph', () => {
      expect(convertMarkdown('일반 단락')).toContain('<p>일반 단락</p>');
    });
  });

  describe('Inline styles', () => {
    it('converts bold', () => {
      expect(convertMarkdown('**굵게**')).toContain('<strong>굵게</strong>');
    });
    it('converts italic', () => {
      expect(convertMarkdown('*기울임*')).toContain('<em>기울임</em>');
    });
    it('converts strikethrough', () => {
      expect(convertMarkdown('~~삭제~~')).toContain('<s>삭제</s>');
    });
    it('converts link', () => {
      const result = convertMarkdown('[링크](https://example.com)');
      expect(result).toContain('href="https://example.com"');
      expect(result).toContain('>링크<');
    });
  });

  describe('Table', () => {
    it('converts table with header and body', () => {
      const md = '| 이름 | 나이 |\n|------|------|\n| 철수 | 25 |';
      const result = convertMarkdown(md);
      expect(result).toContain('<table>');
      expect(result).toContain('<thead>');
      expect(result).toContain('<tbody>');
      expect(result).toContain('이름');
      expect(result).toContain('철수');
    });
  });

  describe('Edge cases', () => {
    it('returns empty string for empty input', () => {
      expect(convertMarkdown('')).toBe('');
    });
    it('returns empty string for whitespace-only input', () => {
      expect(convertMarkdown('   \n  ')).toBe('');
    });
    it('handles mixed markdown without error', () => {
      const mixed = '# Title\n\n- item\n\n```js\nconsole.log(1)\n```\n\n> quote\n\n---';
      expect(() => convertMarkdown(mixed)).not.toThrow();
    });
  });
});
