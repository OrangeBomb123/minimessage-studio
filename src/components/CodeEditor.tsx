import {
  autocompletion,
  completionKeymap,
  startCompletion,
} from '@codemirror/autocomplete';
import {
  defaultKeymap,
  history,
  historyKeymap,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands';
import { indentUnit } from '@codemirror/language';
import {
  EditorState,
  RangeSetBuilder,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder,
  rectangularSelection,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { TagDoc } from '../lib/catalog';
import { miniMessageCompletions } from '../lib/completion';
import { lexMiniMessage, type Token } from '../lib/parser';
import { classifyTag } from '../lib/tag-meta';

export interface EditorCursor {
  line: number;
  column: number;
}

export interface EditorHistory {
  canUndo: boolean;
  canRedo: boolean;
}

export interface EditorHandle {
  focus(): void;
  replaceAll(text: string): void;
  insertDoc(doc: TagDoc): void;
  insertColor(name: string, hex: string, label?: string): void;
  toggleWrap(open: string, close: string, placeholder: string): void;
  jumpTo(from: number, to: number): void;
  undo(): void;
  redo(): void;
  startCompletion(): void;
}

interface CodeEditorProps {
  initialDoc: string;
  onDocChange: (value: string) => void;
  onCursor: (cursor: EditorCursor) => void;
  onHistory: (history: EditorHistory) => void;
  onSave: () => void;
}

function markIfVisible(
  builder: RangeSetBuilder<Decoration>,
  ranges: readonly { from: number; to: number }[],
  from: number,
  to: number,
  className: string,
): void {
  if (to <= from) return;
  for (const range of ranges) {
    const start = Math.max(from, range.from);
    const end = Math.min(to, range.to);
    if (start < end) {
      builder.add(start, end, Decoration.mark({ class: className }));
      return;
    }
  }
}

function decorateToken(
  builder: RangeSetBuilder<Decoration>,
  ranges: readonly { from: number; to: number }[],
  token: Token,
): void {
  if (token.kind === 'text') return;
  if (token.kind === 'escape') {
    markIfVisible(builder, ranges, token.start, token.end, 'cm-mm-escape');
    return;
  }
  if (token.kind === 'malformed') {
    markIfVisible(builder, ranges, token.start, token.end, 'cm-mm-invalid');
    return;
  }

  const cls = classifyTag(token.name);
  if (cls.type === 'unknown') {
    const invalidHex = token.name.startsWith('#');
    markIfVisible(
      builder,
      ranges,
      token.start,
      token.end,
      invalidHex ? 'cm-mm-invalid' : 'cm-mm-unknown',
    );
    return;
  }

  const prefixLength = token.closing ? 2 : 1;
  markIfVisible(builder, ranges, token.start, token.start + prefixLength, 'cm-mm-punct');
  markIfVisible(
    builder,
    ranges,
    token.nameStart,
    token.nameEnd,
    `cm-mm-tag-name cm-mm-cat-${cls.category}${token.closing ? ' cm-mm-closing' : ''}`,
  );
  for (const arg of token.args) {
    markIfVisible(
      builder,
      ranges,
      arg.start,
      arg.end,
      arg.quoted ? 'cm-mm-string' : 'cm-mm-arg',
    );
  }
  if (token.selfClosing && token.end - 2 >= token.nameEnd) {
    markIfVisible(builder, ranges, token.end - 2, token.end - 1, 'cm-mm-punct');
  }
  markIfVisible(builder, ranges, token.end - 1, token.end, 'cm-mm-punct');
}

function buildSyntaxDecorations(view: EditorView): DecorationSet {
  const tokens = lexMiniMessage(view.state.doc.toString());
  const ranges = view.visibleRanges;
  const builder = new RangeSetBuilder<Decoration>();
  for (const token of tokens) {
    // Tokens are sorted; stop once we are past every visible range.
    const lastRange = ranges[ranges.length - 1];
    if (lastRange && token.start > lastRange.to) break;
    decorateToken(builder, ranges, token);
  }
  return builder.finish();
}

const miniMessageSyntax = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildSyntaxDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildSyntaxDecorations(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function historySnapshot(state: EditorState): EditorHistory {
  return { canUndo: undoDepth(state) > 0, canRedo: redoDepth(state) > 0 };
}

function selectionOf(view: EditorView): { from: number; to: number } {
  const main = view.state.selection.main;
  return { from: main.from, to: main.to };
}

/**
 * CodeMirror 6 is intentionally wrapped behind a tiny imperative handle so the
 * rest of the app can stay declarative while snippets and diagnostics can still
 * manipulate selections and history precisely.
 */
export const CodeEditor = forwardRef<EditorHandle, CodeEditorProps>(function CodeEditor(
  { initialDoc, onDocChange, onCursor, onHistory, onSave },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onDocChangeRef = useRef(onDocChange);
  const onCursorRef = useRef(onCursor);
  const onHistoryRef = useRef(onHistory);
  const onSaveRef = useRef(onSave);

  onDocChangeRef.current = onDocChange;
  onCursorRef.current = onCursor;
  onHistoryRef.current = onHistory;
  onSaveRef.current = onSave;

  const emitCursor = (view: EditorView) => {
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    onCursorRef.current({ line: line.number, column: head - line.from + 1 });
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const extensions: Extension[] = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      dropCursor(),
      rectangularSelection(),
      history(),
      EditorView.lineWrapping,
      EditorState.tabSize.of(2),
      indentUnit.of('  '),
      miniMessageSyntax,
      autocompletion({
        override: [miniMessageCompletions],
        activateOnTyping: true,
        icons: true,
        maxRenderedOptions: 12,
      }),
      placeholder('在这里输入 MiniMessage…  试试 <gradient:#7CF7C4:#62A8FF><bold>你好，世界</bold></gradient>'),
      EditorView.contentAttributes.of({
        'aria-label': 'MiniMessage 源代码编辑器',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
      }),
      keymap.of([
        {
          key: 'Mod-s',
          preventDefault: true,
          run: () => {
            onSaveRef.current();
            return true;
          },
        },
        { key: 'Ctrl-Space', run: startCompletion },
        { key: 'Mod-Space', run: startCompletion },
        ...completionKeymap,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          onDocChangeRef.current(update.state.doc.toString());
        }
        if (update.docChanged || update.selectionSet) {
          emitCursor(update.view);
        }
        onHistoryRef.current(historySnapshot(update.state));
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: initialDoc, extensions }),
      parent: host,
    });
    viewRef.current = view;
    emitCursor(view);
    onHistoryRef.current(historySnapshot(view.state));

    return () => {
      view.destroy();
      if (viewRef.current === view) viewRef.current = null;
    };
    // The editor owns its document after mount; subsequent updates arrive via
    // the imperative handle and updateListener callbacks held in refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focus() {
        viewRef.current?.focus();
      },

      replaceAll(text: string) {
        const view = viewRef.current;
        if (!view) return;
        const length = view.state.doc.length;
        view.dispatch({
          changes: { from: 0, to: length, insert: text },
          selection: { anchor: 0 },
          scrollIntoView: true,
          userEvent: 'input.replace',
        });
        view.focus();
      },

      insertDoc(doc: TagDoc) {
        const view = viewRef.current;
        if (!view) return;
        const selection = selectionOf(view);
        const selected = view.state.sliceDoc(selection.from, selection.to);

        if (doc.body && selected.length > 0) {
          const index = doc.sample.indexOf(doc.body);
          const open = doc.sample.slice(0, index);
          const close = doc.sample.slice(index + doc.body.length);
          const insert = open + selected + close;
          view.dispatch({
            changes: { from: selection.from, to: selection.to, insert },
            selection: {
              anchor: selection.from + open.length,
              head: selection.from + open.length + selected.length,
            },
            scrollIntoView: true,
            userEvent: 'input.snippet',
          });
          view.focus();
          return;
        }

        const insert = doc.sample;
        const bodyIndex = doc.body ? doc.sample.indexOf(doc.body) : -1;
        const anchor =
          bodyIndex >= 0
            ? selection.from + bodyIndex
            : selection.from + insert.length;
        const head =
          bodyIndex >= 0 ? anchor + doc.body!.length : anchor;
        view.dispatch({
          changes: { from: selection.from, to: selection.to, insert },
          selection: { anchor, head },
          scrollIntoView: true,
          userEvent: 'input.snippet',
        });
        view.focus();
      },

      insertColor(name: string, hex: string, label = '颜色') {
        const view = viewRef.current;
        if (!view) return;
        const isHex = name.startsWith('#');
        const tagName = isHex ? hex.toUpperCase() : name;
        const open = `<${tagName}>`;
        const close = `</${tagName}>`;
        const placeholder = `${label}文字`;
        const selection = selectionOf(view);
        const selected = view.state.sliceDoc(selection.from, selection.to);
        const insert = open + (selected || placeholder) + close;
        const anchor = selection.from + open.length;
        const head = anchor + (selected || placeholder).length;
        view.dispatch({
          changes: { from: selection.from, to: selection.to, insert },
          selection: { anchor, head },
          scrollIntoView: true,
          userEvent: 'input.snippet',
        });
        view.focus();
      },

      toggleWrap(open: string, close: string, placeholderText: string) {
        const view = viewRef.current;
        if (!view) return;
        const selection = selectionOf(view);
        const selected = view.state.sliceDoc(selection.from, selection.to);
        if (selected.length > 0) {
          const before = view.state.sliceDoc(
            Math.max(0, selection.from - open.length),
            selection.from,
          );
          const after = view.state.sliceDoc(
            selection.to,
            Math.min(view.state.doc.length, selection.to + close.length),
          );

          if (before === open && after === close) {
            view.dispatch({
              changes: [
                { from: selection.from - open.length, to: selection.from, insert: '' },
                { from: selection.to, to: selection.to + close.length, insert: '' },
              ],
              selection: {
                anchor: selection.from - open.length,
                head: selection.to - open.length,
              },
              scrollIntoView: true,
              userEvent: 'input.snippet',
            });
            view.focus();
            return;
          }

          if (
            selected.length >= open.length + close.length &&
            selected.startsWith(open) &&
            selected.endsWith(close)
          ) {
            const inner = selected.slice(open.length, selected.length - close.length);
            view.dispatch({
              changes: { from: selection.from, to: selection.to, insert: inner },
              selection: { anchor: selection.from, head: selection.from + inner.length },
              scrollIntoView: true,
              userEvent: 'input.snippet',
            });
            view.focus();
            return;
          }
        }

        const content = selected || placeholderText;
        const insert = open + content + close;
        const anchor = selection.from + open.length;
        view.dispatch({
          changes: { from: selection.from, to: selection.to, insert },
          selection: { anchor, head: anchor + content.length },
          scrollIntoView: true,
          userEvent: 'input.snippet',
        });
        view.focus();
      },

      jumpTo(from: number, to: number) {
        const view = viewRef.current;
        if (!view) return;
        const docLength = view.state.doc.length;
        const anchor = Math.max(0, Math.min(docLength, from));
        const head = Math.max(anchor, Math.min(docLength, to));
        view.dispatch({
          selection: { anchor, head },
          scrollIntoView: true,
        });
        view.focus();
      },

      undo() {
        const view = viewRef.current;
        if (!view) return;
        undo(view);
        view.focus();
      },

      redo() {
        const view = viewRef.current;
        if (!view) return;
        redo(view);
        view.focus();
      },

      startCompletion() {
        const view = viewRef.current;
        if (!view) return;
        view.focus();
        startCompletion(view);
      },
    }),
    [],
  );

  return <div className="code-editor" ref={hostRef} />;
});
