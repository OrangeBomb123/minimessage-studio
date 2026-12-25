import {
  Blend,
  Bold,
  Code2,
  CornerDownLeft,
  Italic,
  MessageSquareText,
  MousePointerClick,
  Rainbow,
  RotateCcw,
  Redo2,
  Sparkles,
  Strikethrough,
  Underline,
  Undo2,
  WandSparkles,
} from 'lucide-react';
import type { ComponentType, RefObject } from 'react';
import { DOC_BY_ID } from '../lib/catalog';
import type { ParseResult } from '../lib/parser';
import {
  CodeEditor,
  type EditorCursor,
  type EditorHandle,
  type EditorHistory,
} from './CodeEditor';

interface EditorPanelProps {
  editorRef: RefObject<EditorHandle | null>;
  initialDoc: string;
  cursor: EditorCursor;
  stats: ParseResult['stats'];
  sourceLength: number;
  visibleLength: number;
  canUndo: boolean;
  canRedo: boolean;
  onDocChange: (value: string) => void;
  onCursor: (cursor: EditorCursor) => void;
  onHistory: (history: EditorHistory) => void;
  onSave: () => void;
}

interface ToolButton {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  open: string;
  close: string;
  placeholder: string;
}

const DECORATION_TOOLS: ToolButton[] = [
  { id: 'bold', label: '加粗', icon: Bold, open: '<bold>', close: '</bold>', placeholder: '重点文字' },
  { id: 'italic', label: '斜体', icon: Italic, open: '<italic>', close: '</italic>', placeholder: '斜体文字' },
  { id: 'underlined', label: '下划线', icon: Underline, open: '<underlined>', close: '</underlined>', placeholder: '下划线文字' },
  { id: 'strikethrough', label: '删除线', icon: Strikethrough, open: '<strikethrough>', close: '</strikethrough>', placeholder: '删除线文字' },
  { id: 'obfuscated', label: '混淆文字', icon: Blend, open: '<obfuscated>', close: '</obfuscated>', placeholder: '混淆文字' },
];

const QUICK_DOCS: { id: string; label: string; icon: ComponentType<{ size?: number }> }[] = [
  { id: 'gradient', label: '渐变文字', icon: Sparkles },
  { id: 'rainbow', label: '彩虹文字', icon: Rainbow },
  { id: 'hover', label: '悬停提示', icon: MessageSquareText },
  { id: 'click', label: '点击事件', icon: MousePointerClick },
  { id: 'newline', label: '换行', icon: CornerDownLeft },
  { id: 'reset', label: '重置样式', icon: RotateCcw },
];

export function EditorPanel({
  editorRef,
  initialDoc,
  cursor,
  stats,
  sourceLength,
  visibleLength,
  canUndo,
  canRedo,
  onDocChange,
  onCursor,
  onHistory,
  onSave,
}: EditorPanelProps) {
  const insertDoc = (id: string) => {
    const doc = DOC_BY_ID.get(id);
    if (doc) editorRef.current?.insertDoc(doc);
  };

  return (
    <section className="panel editor-panel" aria-label="MiniMessage 编辑器">
      <header className="panel-head editor-head">
        <div className="panel-heading">
          <span className="heading-icon editor-icon">
            <Code2 size={15} />
          </span>
          <h2>编辑器</h2>
          <span className="file-pill">source.mm</span>
        </div>
        <div className="editor-mode" title="Adventure 默认的宽松解析模式：未闭合标签会自动闭合">
          <span className="mode-dot" />
          宽松解析
        </div>
      </header>

      <div className="editor-toolbar" role="toolbar" aria-label="格式工具栏">
        <div className="toolbar-group" role="group" aria-label="文字样式">
          {DECORATION_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                className="tool-btn"
                onClick={() => editorRef.current?.toggleWrap(tool.open, tool.close, tool.placeholder)}
                aria-label={tool.label}
                title={`${tool.label} · 可再次点击取消`}
              >
                <Icon size={15} strokeWidth={2.2} />
              </button>
            );
          })}
        </div>

        <span className="toolbar-sep" aria-hidden="true" />

        <div className="toolbar-group" role="group" aria-label="效果与事件">
          {QUICK_DOCS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`tool-btn${id === 'rainbow' ? ' tool-rainbow' : ''}`}
              onClick={() => insertDoc(id)}
              aria-label={label}
              title={label}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>

        <span className="toolbar-spacer" />

        <span className="toolbar-sep mobile-tool-sep" aria-hidden="true" />

        <div className="toolbar-group mobile-tool-group" role="group" aria-label="编辑历史">
          <button
            type="button"
            className="tool-btn"
            onClick={() => editorRef.current?.undo()}
            disabled={!canUndo}
            aria-label="撤销"
            title="撤销 (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="tool-btn"
            onClick={() => editorRef.current?.redo()}
            disabled={!canRedo}
            aria-label="重做"
            title="重做 (Ctrl+Shift+Z)"
          >
            <Redo2 size={15} />
          </button>
        </div>

        <button
          type="button"
          className="tool-btn tool-complete"
          onClick={() => editorRef.current?.startCompletion()}
          title="标签补全 (Ctrl+Space)"
          aria-label="打开标签补全"
        >
          <WandSparkles size={15} />
          <span>补全</span>
        </button>
      </div>

      <div className="editor-body">
        <CodeEditor
          ref={editorRef}
          initialDoc={initialDoc}
          onDocChange={onDocChange}
          onCursor={onCursor}
          onHistory={onHistory}
          onSave={onSave}
        />
      </div>

      <footer className="editor-status">
        <div className="status-group">
          <span>
            行 {cursor.line}，列 {cursor.column}
          </span>
          <i aria-hidden="true" />
          <span>{sourceLength.toLocaleString('zh-CN')} 字符</span>
          <i aria-hidden="true" />
          <span>{visibleLength.toLocaleString('zh-CN')} 可见字符</span>
          <i aria-hidden="true" className="status-optional" />
          <span className="status-optional">{stats.tagCount} 个标签</span>
        </div>
        <div className="status-shortcut">
          <kbd>Ctrl</kbd>
          <span>+</span>
          <kbd>Space</kbd>
          <span>标签补全</span>
        </div>
      </footer>
    </section>
  );
}
