'use client';

import type { Editor, JSONContent } from '@tiptap/core';
import Suggestion from '@tiptap/suggestion';
import { Extension } from '@tiptap/core';
import { EditorContent, ReactRenderer, useEditor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import tippy, { type Instance as TippyInstance } from 'tippy.js';

import { buildExtensions } from '@/lib/editor/schema';

import { EditorToolbar } from './toolbar';
import {
  SlashMenu,
  filterCommands,
  type SlashCommand,
  type SlashMenuHandle,
} from './slash-menu';

/** Wires the "/" suggestion popup into the editor. */
const SlashCommands = Extension.create({
  name: 'slashCommands',
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashCommand>({
        editor: this.editor,
        char: '/',
        // Only offer the menu at the start of an empty-ish block, so typing a
        // slash mid-sentence (URLs, dates) never interrupts writing.
        allowSpaces: false,
        startOfLine: true,
        items: ({ query }) => filterCommands(query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let component: ReactRenderer<SlashMenuHandle> | null = null;
          let popup: TippyInstance | null = null;

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashMenu, {
                props,
                editor: props.editor,
              });

              const rect = props.clientRect?.();
              if (!rect) return;

              popup = tippy(document.body, {
                getReferenceClientRect: () => props.clientRect?.() ?? rect,
                appendTo: () => document.body,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: 'manual',
                placement: 'bottom-start',
              });
            },
            onUpdate: (props) => {
              component?.updateProps(props);
              const rect = props.clientRect?.();
              if (rect) {
                popup?.setProps({ getReferenceClientRect: () => props.clientRect?.() ?? rect });
              }
            },
            onKeyDown: (props) => {
              if (props.event.key === 'Escape') {
                popup?.hide();
                return true;
              }
              return component?.ref?.onKeyDown(props.event) ?? false;
            },
            onExit: () => {
              popup?.destroy();
              component?.destroy();
              popup = null;
              component = null;
            },
          };
        },
      }),
    ];
  },
});

export function RichEditor({
  siteId,
  initialContent,
  onChange,
  onUploadStateChange,
}: {
  siteId: string;
  initialContent: JSONContent;
  onChange: (doc: JSONContent) => void;
  onUploadStateChange?: (uploading: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => onUploadStateChange?.(uploads > 0), [uploads, onUploadStateChange]);

  const editor = useEditor({
    extensions: [...buildExtensions(), SlashCommands],
    content: initialContent,
    // Server-rendering the editor would mismatch on hydration.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          'prose-editor min-h-[60vh] w-full max-w-none px-1 py-4 focus:outline-none',
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []);
        const images = files.filter((file) => file.type.startsWith('image/'));
        if (images.length === 0) return false;
        event.preventDefault();
        images.forEach((file) => void upload(file));
        return true;
      },
      handleDrop(view, event) {
        const files = Array.from((event as DragEvent).dataTransfer?.files ?? []);
        const images = files.filter((file) => file.type.startsWith('image/'));
        if (images.length === 0) return false;
        event.preventDefault();
        images.forEach((file) => void upload(file));
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => onChange(instance.getJSON()),
  });

  const upload = useCallback(
    async (file: File) => {
      if (!editor) return;

      setUploads((count) => count + 1);
      setUploadError(null);

      try {
        const body = new FormData();
        body.set('file', file);
        body.set('siteId', siteId);

        const response = await fetch('/api/media/upload', { method: 'POST', body });
        const result = (await response.json()) as
          | { url: string; width: number; height: number }
          | { error: string };

        if (!response.ok || 'error' in result) {
          setUploadError('error' in result ? result.error : '画像をアップロードできませんでした');
          return;
        }

        editor
          .chain()
          .focus()
          .setImage({ src: result.url, alt: file.name })
          .createParagraphNear()
          .run();
      } catch {
        setUploadError('通信に失敗しました。電波状況を確認してください。');
      } finally {
        setUploads((count) => count - 1);
      }
    },
    [editor, siteId],
  );

  // The slash menu's image command asks the shell to open the file picker.
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const open = () => fileInput.current?.click();
    dom.addEventListener('kantan:pick-image', open);
    return () => dom.removeEventListener('kantan:pick-image', open);
  }, [editor]);

  if (!editor) {
    return <div className="min-h-[60vh] animate-pulse rounded-lg bg-[var(--surface-muted)]" />;
  }

  return (
    <div>
      <EditorToolbar editor={editor} onPickImage={() => fileInput.current?.click()} />

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          Array.from(event.target.files ?? []).forEach((file) => void upload(file));
          event.target.value = '';
        }}
      />

      <EditorContent editor={editor} />

      {uploads > 0 && (
        <p className="text-sm text-[var(--text-muted)]">画像をアップロードしています…</p>
      )}
      {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
    </div>
  );
}

export type { Editor };
