import { describe, expect, it } from 'vitest';

import { extractPlainText, findFirstImage, renderDocumentToHtml } from './render';

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

const doc = (content: unknown[]) => ({ type: 'doc', content }) as never;

describe('renderDocumentToHtml', () => {
  it('renders paragraphs and headings', () => {
    const html = renderDocumentToHtml(
      doc([
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '見出し' }] },
        paragraph('本文です。'),
      ]),
    );

    expect(html).toContain('<h2>見出し</h2>');
    expect(html).toContain('<p>本文です。</p>');
  });

  it('renders marks', () => {
    const html = renderDocumentToHtml(
      doc([
        {
          type: 'paragraph',
          content: [{ type: 'text', marks: [{ type: 'bold' }], text: '太字' }],
        },
      ]),
    );
    expect(html).toContain('<strong>太字</strong>');
  });

  it('renders images with lazy loading', () => {
    const html = renderDocumentToHtml(
      doc([{ type: 'image', attrs: { src: 'https://cdn.example.com/a.webp', alt: '猫' } }]),
    );

    expect(html).toContain('src="https://cdn.example.com/a.webp"');
    expect(html).toContain('loading="lazy"');
  });

  // The stored document originates in the browser, so rendering is the point
  // where untrusted structure must be discarded rather than passed through.
  it('drops nodes that are not in the schema', () => {
    const html = renderDocumentToHtml(
      doc([
        { type: 'script', content: [{ type: 'text', text: 'alert(1)' }] },
        paragraph('安全な本文'),
      ]),
    );

    expect(html).not.toContain('<script');
    expect(html).toContain('安全な本文');
  });

  it('drops attributes that are not in the schema', () => {
    const html = renderDocumentToHtml(
      doc([
        {
          type: 'paragraph',
          attrs: { onclick: 'alert(1)' },
          content: [{ type: 'text', text: 'x' }],
        },
      ]),
    );

    expect(html).not.toContain('onclick');
  });

  it('refuses link protocols outside the allowlist', () => {
    const html = renderDocumentToHtml(
      doc([
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
              text: 'click',
            },
          ],
        },
      ]),
    );

    expect(html).not.toContain('javascript:');
  });

  it('keeps allowed link protocols and hardens the anchor', () => {
    const html = renderDocumentToHtml(
      doc([
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
              text: 'link',
            },
          ],
        },
      ]),
    );

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('returns an empty string rather than throwing on a malformed document', () => {
    expect(renderDocumentToHtml({ type: 'not-a-doc' } as never)).toBe('');
  });
});

describe('extractPlainText', () => {
  it('joins the text of every node', () => {
    expect(extractPlainText(doc([paragraph('こんにちは'), paragraph('世界')]))).toBe(
      'こんにちは世界',
    );
  });

  it('truncates with an ellipsis', () => {
    const text = extractPlainText(doc([paragraph('あ'.repeat(300))]), 10);
    expect(text).toHaveLength(11);
    expect(text.endsWith('…')).toBe(true);
  });

  it('handles an empty document', () => {
    expect(extractPlainText(doc([]))).toBe('');
  });
});

describe('findFirstImage', () => {
  it('finds an image nested anywhere in the document', () => {
    const src = findFirstImage(
      doc([
        paragraph('前書き'),
        { type: 'image', attrs: { src: 'https://cdn.example.com/first.webp' } },
        { type: 'image', attrs: { src: 'https://cdn.example.com/second.webp' } },
      ]),
    );

    expect(src).toBe('https://cdn.example.com/first.webp');
  });

  it('returns null when there is no image', () => {
    expect(findFirstImage(doc([paragraph('文章のみ')]))).toBeNull();
  });
});
