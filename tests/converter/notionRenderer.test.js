import { describe, it, expect } from 'vitest';
import { convertMarkdown, stripMarkdownImages } from '../../src/renderer/src/converter/index.js';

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
    it('preserves a non-default ordered list start number', () => {
      const result = convertMarkdown('5. 다섯째\n6. 여섯째');
      expect(result).toContain('<ol start="5">');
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

  describe('Images', () => {
    it('converts https images', () => {
      const result = convertMarkdown('![Diagram](https://example.com/diagram.png)');
      expect(result).toContain('<img');
      expect(result).toContain('src="https://example.com/diagram.png"');
      expect(result).toContain('alt="Diagram"');
    });

    it('converts supported data URL images', () => {
      const result = convertMarkdown('![Pasted](data:image/png;base64,iVBORw0KGgo=)');
      expect(result).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    });

    it('omits unsafe image protocols', () => {
      const result = convertMarkdown('![Bad](javascript:alert(1))');
      expect(result).not.toContain('<img');
      expect(result).not.toContain('javascript:');
    });

    it('resolves local image references while rendering', () => {
      const result = convertMarkdown('![Local](mdc-image:1)', {
        resolveImageHref: (href) => href === 'mdc-image:1'
          ? 'data:image/png;base64,iVBORw0KGgo='
          : null,
      });
      expect(result).toContain('src="data:image/png;base64,iVBORw0KGgo="');
      expect(result).toContain('alt="Local"');
    });

    it('resolves image references to URLs while rendering', () => {
      const result = convertMarkdown('![Remote](mdc-image:remote)', {
        resolveImageHref: (href) => href === 'mdc-image:remote'
          ? 'https://example.com/remote.png'
          : null,
      });
      expect(result).toContain('src="https://example.com/remote.png"');
      expect(result).not.toContain('mdc-image:remote');
    });

    it('omits images for Notion copy mode', () => {
      const result = convertMarkdown('before ![Remote](mdc-image:remote) after', {
        imageMode: 'omit',
        resolveImageHref: () => 'https://example.com/remote.png',
      });
      expect(result).not.toContain('<img');
      expect(result).not.toContain('https://example.com/remote.png');
      expect(result).not.toContain('mdc-image:remote');
      expect(result).toContain('before  after');
    });

    it('renders images again after omit mode', () => {
      convertMarkdown('![Remote](mdc-image:remote)', { imageMode: 'omit' });
      const result = convertMarkdown('![Remote](https://example.com/remote.png)');
      expect(result).toContain('<img');
      expect(result).toContain('src="https://example.com/remote.png"');
    });

    it('omits unresolved local image references', () => {
      const result = convertMarkdown('![Missing](mdc-image:missing)');
      expect(result).not.toContain('<img');
      expect(result).not.toContain('mdc-image:missing');
    });

    it('escapes image attributes', () => {
      const result = convertMarkdown('![A "quote"](https://example.com/a?x=1&y=2 "T <x>")');
      expect(result).toContain('alt="A &quot;quote&quot;"');
      expect(result).toContain('src="https://example.com/a?x=1&amp;y=2"');
      expect(result).toContain('title="T &lt;x&gt;"');
    });
  });

  describe('stripMarkdownImages', () => {
    it('removes internal image references from plain text markdown', () => {
      const markdown = 'before\n\n![Local](mdc-image:1)\n\nafter';
      expect(stripMarkdownImages(markdown)).toBe('before\n\nafter');
    });

    it('removes URL images from plain text markdown', () => {
      const markdown = 'before ![Remote](https://example.com/image.png) after';
      expect(stripMarkdownImages(markdown)).toBe('before  after');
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
