import { describe, expect, it } from 'vitest';
import {
  convertForNotion,
  convertForOneNote,
  convertForPreview,
} from '../../src/renderer/src/converter/index.js';

describe('convertForOneNote', () => {
  it('renders semantic block elements', () => {
    const markdown = '# 제목\n\n- 항목\n\n> 인용\n\n| 이름 | 값 |\n| --- | --- |\n| A | 1 |';
    const result = convertForOneNote(markdown);

    expect(result).toContain('<h1>제목</h1>');
    expect(result).toContain('<ul');
    expect(result).toContain('<blockquote');
    expect(result).toContain('<table');
    expect(result).not.toContain('<tr><tr>');
  });

  it('preserves indentation for nested lists with portable inline spacing', () => {
    const result = convertForOneNote('- parent\n  - child\n    - grandchild');

    expect(result.match(/<ul style="margin:0.25em 0;padding-left:2em">/g)).toHaveLength(3);
    expect(result).toContain('<li style="margin:0.1em 0">parent<ul');
    expect(result).toContain('child<ul');
    expect(result).toContain('grandchild</li>');
  });

  it('preserves a non-default ordered-list start number', () => {
    const result = convertForOneNote('5. fifth\n6. sixth');

    expect(result).toContain('<ol start="5" style="margin:0.25em 0;padding-left:2em">');
    expect(result).toContain('fifth</li>');
    expect(result).toContain('sixth</li>');
  });

  it('does not add a redundant start attribute for lists beginning at one', () => {
    const result = convertForOneNote('1. first\n2. second');

    expect(result).toContain('<ol style="margin:0.25em 0;padding-left:2em">');
    expect(result).not.toContain('start="1"');
  });

  it('uses visible text markers for task-list indentation instead of form inputs', () => {
    const result = convertForOneNote('- [ ] todo\n- [x] done');

    expect(result).toContain('☐ todo');
    expect(result).toContain('☑ done');
    expect(result).not.toContain('<input');
  });

  it('adds portable indentation to blockquotes', () => {
    const result = convertForOneNote('> indented quote');

    expect(result).toContain('margin:0.5em 0 0.5em 1em');
    expect(result).toContain('padding-left:1em');
  });

  it('uses minimal inline styles for code and strikethrough', () => {
    const result = convertForOneNote('`inline` and ~~removed~~\n\n```js\nconst x = 1;\n```');

    expect(result).toContain('<code style="font-family:Consolas,monospace">inline</code>');
    expect(result).toContain('<span style="text-decoration:line-through">removed</span>');
    expect(result).toContain('<pre style="font-family:Consolas,monospace;white-space:pre-wrap">');
    expect(result).toContain('class="language-js"');
  });

  it('keeps safe web and mail links', () => {
    expect(convertForOneNote('[Web](https://example.com)')).toContain('href="https://example.com"');
    expect(convertForOneNote('[Mail](mailto:test@example.com)')).toContain('href="mailto:test@example.com"');
  });

  it('removes unsafe and unsupported link protocols without losing text', () => {
    const unsafe = convertForOneNote('[Bad](javascript:alert(1))');
    const local = convertForOneNote('[Local](file:///C:/secret.txt)');

    expect(unsafe).not.toContain('javascript:');
    expect(unsafe).toContain('Bad');
    expect(local).not.toContain('file:');
    expect(local).toContain('Local');
  });

  it('escapes raw HTML instead of copying executable markup', () => {
    const result = convertForOneNote('<script>alert(1)</script><img src=x onerror=alert(2)>');

    expect(result).not.toContain('<script>');
    expect(result).not.toContain('<img');
    expect(result).toContain('&lt;script&gt;');
  });

  it('renders resolved internal images for OneNote', () => {
    const result = convertForOneNote('![Diagram](mdc-image:1)', {
      resolveImageHref: (href) => href === 'mdc-image:1'
        ? 'data:image/png;base64,iVBORw0KGgo='
        : null,
    });

    expect(result).toContain('src="data:image/png;base64,iVBORw0KGgo="');
    expect(result).toContain('alt="Diagram"');
  });

  it('omits unresolved or unsafe images', () => {
    expect(convertForOneNote('![Missing](mdc-image:missing)')).not.toContain('<img');
    expect(convertForOneNote('![Relative](images/local.png)')).not.toContain('<img');
    expect(convertForOneNote('![Http](http://example.com/image.png)')).not.toContain('<img');
    expect(convertForOneNote('![Bad](javascript:alert(1))')).not.toContain('<img');
  });
});

describe('converter target isolation', () => {
  it('does not leak OneNote styles into preview or Notion output', () => {
    const markdown = '`code` ~~removed~~ ![Image](https://example.com/image.png)';
    const oneNote = convertForOneNote(markdown);
    const notion = convertForNotion(markdown);
    const preview = convertForPreview(markdown);

    expect(oneNote).toContain('font-family:Consolas');
    expect(notion).not.toContain('font-family:Consolas');
    expect(notion).not.toContain('<img');
    expect(preview).toContain('<img');
    expect(preview).toContain('<s>removed</s>');
  });

  it('returns stable results regardless of call order', () => {
    const markdown = '![Image](https://example.com/image.png)';
    const previewBefore = convertForPreview(markdown);
    convertForNotion(markdown);
    convertForOneNote(markdown);
    const previewAfter = convertForPreview(markdown);

    expect(previewAfter).toBe(previewBefore);
  });
});
