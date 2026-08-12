import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import StarterKit from '@tiptap/starter-kit';
import type { Extensions, JSONContent } from '@tiptap/core';

/**
 * The document schema, shared by the browser editor and the server-side HTML
 * renderer. Both must use the identical extension list or `generateHTML` will
 * silently drop nodes the editor produced.
 */
export function buildExtensions(options: { placeholder?: string } = {}): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      codeBlock: { HTMLAttributes: { class: 'code-block' } },
    }),
    Typography,
    Link.configure({
      openOnClick: false,
      autolink: true,
      // Rendered HTML is served on tenant domains, so untrusted schemes here
      // would be a stored-XSS vector.
      protocols: ['http', 'https', 'mailto'],
      HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
    }),
    Image.configure({
      inline: false,
      allowBase64: false,
      HTMLAttributes: { loading: 'lazy', decoding: 'async' },
    }),
    Placeholder.configure({
      placeholder: options.placeholder ?? '本文を入力するか、「/」でメニューを開きます…',
    }),
  ];
}

export const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

/** True when the document has no text and no media worth saving. */
export function isEmptyDoc(doc: JSONContent | null | undefined): boolean {
  if (!doc?.content?.length) return true;
  return !JSON.stringify(doc).match(/"(text|src)":"[^"]/);
}
