import 'server-only';

import { getSchema } from '@tiptap/core';
import { generateHTML } from '@tiptap/html';
import type { JSONContent } from '@tiptap/core';

import { buildExtensions } from './schema';

/** Built once — assembling the schema parses every extension. */
let cachedSchema: ReturnType<typeof getSchema> | null = null;

function schema() {
  cachedSchema ??= getSchema(buildExtensions());
  return cachedSchema;
}

/**
 * Removes nodes and marks the schema does not define.
 *
 * ProseMirror throws on an unknown node type rather than skipping it, so
 * without this one stray node would blank an entire post. The stored document
 * is client-supplied — autosave accepts arbitrary JSON — so this is both the
 * robustness guard and the point where untrusted structure is discarded.
 */
export function pruneToSchema(node: JSONContent): JSONContent | null {
  const { nodes, marks } = schema();

  if (typeof node.type !== 'string' || !nodes[node.type]) return null;

  const pruned: JSONContent = { type: node.type };

  if (node.text !== undefined) pruned.text = node.text;

  if (node.attrs) {
    // Keep only attributes the node type declares, so stray handlers such as
    // onclick cannot ride along into the rendered HTML.
    const allowed = nodes[node.type].spec.attrs ?? {};
    const attrs = Object.fromEntries(
      Object.entries(node.attrs).filter(([key]) => key in allowed),
    );
    if (Object.keys(attrs).length > 0) pruned.attrs = attrs;
  }

  if (node.marks) {
    const kept = node.marks.filter((mark) => typeof mark.type === 'string' && marks[mark.type]);
    if (kept.length > 0) pruned.marks = kept;
  }

  if (node.content) {
    const children = node.content
      .map(pruneToSchema)
      .filter((child): child is JSONContent => child !== null);
    if (children.length > 0) pruned.content = children;
  }

  return pruned;
}

/**
 * Renders a stored document to HTML on the server.
 *
 * Done at save time rather than on every page view so public rendering is a
 * single column read.
 */
export function renderDocumentToHtml(doc: JSONContent): string {
  try {
    const pruned = pruneToSchema(doc);
    if (!pruned || pruned.type !== 'doc') return '';
    return generateHTML(pruned, buildExtensions());
  } catch (error) {
    console.warn('[editor] failed to render document:', error);
    return '';
  }
}

/** Plain text, used for excerpts and search. */
export function extractPlainText(doc: JSONContent, maxLength = 200): string {
  const parts: string[] = [];

  const walk = (node: JSONContent) => {
    if (node.text) parts.push(node.text);
    node.content?.forEach(walk);
  };
  walk(doc);

  const text = parts.join('').replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

/** First image in the document, used as a fallback cover/OGP image. */
export function findFirstImage(doc: JSONContent): string | null {
  let found: string | null = null;

  const walk = (node: JSONContent) => {
    if (found) return;
    if (node.type === 'image' && typeof node.attrs?.src === 'string') {
      found = node.attrs.src;
      return;
    }
    node.content?.forEach(walk);
  };
  walk(doc);

  return found;
}
