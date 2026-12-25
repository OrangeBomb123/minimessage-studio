import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileInput,
  FileJson,
  FilePlus2,
  FileText,
  LayoutTemplate,
  LoaderCircle,
  PanelLeftOpen,
  Redo2,
  Undo2,
} from 'lucide-react';
import type { MessageExample } from '../lib/examples';

export type HeaderMenu = 'templates' | 'export' | null;

export type ExportAction =
  | 'download-txt'
  | 'download-json'
  | 'copy-source'
  | 'copy-plain'
  | 'copy-json'
  | 'import';

export type SaveState = 'saved' | 'saving' | 'error';

interface HeaderProps {
  title: string;
  content: string;
  saveState: SaveState;
  canUndo: boolean;
  canRedo: boolean;
  sidebarOpen: boolean;
  menu: HeaderMenu;
  examples: MessageExample[];
  onTitleChange: (value: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onNew: () => void;
  onToggleSidebar: () => void;
  onMenuChange: (menu: HeaderMenu) => void;
  onLoadExample: (example: MessageExample) => void;
  onExport: (action: ExportAction) => void;
}

const SAVE_LABEL: Record<SaveState, string> = {
  saved: '已保存到本机',
  saving: '正在保存…',
  error: '保存失败',
};

export function Header({
  title,
  content,
  saveState,
  canUndo,
  canRedo,
  sidebarOpen,
  menu,
  examples,
  onTitleChange,
  onUndo,
  onRedo,
  onNew,
  onToggleSidebar,
  onMenuChange,
  onLoadExample,
  onExport,
}: HeaderProps) {
  const SaveIcon =
    saveState === 'saved' ? CheckCircle2 : saveState === 'saving' ? LoaderCircle : AlertCircle;

  const dismissThen = (action: () => void) => {
    onMenuChange(null);
    action();
  };

  return (
    <header className="app-header">
      <a className="brand" href="#" aria-label="MiniMessage Studio 首页" onClick={(event) => event.preventDefault()}>
        <span className="brand-mark" aria-hidden="true">
          <span className="brand-bracket">&lt;</span>
          <span className="brand-slash">/</span>
          <span className="brand-bracket">&gt;</span>
        </span>
        <span className="brand-text">
          <span className="brand-line">
            <span className="brand-name">MiniMessage</span>
            <span className="brand-badge">STUDIO</span>
          </span>
          <span className="brand-tagline">把文字写成作品</span>
        </span>
        <span
          className="brand-ai"
          title="AI 编写说明：本项目由 AI 编程助手（DeepSeek Harness）编写"
        >
          <Bot size={11} aria-hidden="true" />
          AI 编写
        </span>
      </a>

      <span className="header-divider" aria-hidden="true" />

      <div className="document-area">
        <input
          type="text"
          className="doc-title"
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          onBlur={(event) => {
            if (!event.target.value.trim()) onTitleChange('未命名消息');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          maxLength={48}
          aria-label="文稿标题"
          title="点击修改文稿标题"
          spellCheck={false}
        />
        <span
          className={`save-state is-${saveState}`}
          role="status"
          aria-live="polite"
          title={SAVE_LABEL[saveState]}
        >
          <SaveIcon size={13} className={saveState === 'saving' ? 'spin' : ''} aria-hidden="true" />
          <span className="save-label">{SAVE_LABEL[saveState]}</span>
        </span>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? '关闭素材库' : '打开素材库'}
          aria-expanded={sidebarOpen}
          title="素材库"
        >
          <PanelLeftOpen size={17} />
        </button>

        <div className="history-group" role="group" aria-label="编辑历史">
          <button
            type="button"
            className="icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="撤销"
            title="撤销 (Ctrl+Z)"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="重做"
            title="重做 (Ctrl+Shift+Z)"
          >
            <Redo2 size={16} />
          </button>
        </div>

        <span className="header-divider header-divider-short" aria-hidden="true" />

        <button
          type="button"
          className="header-btn ghost"
          onClick={onNew}
          aria-label="新建空白文稿"
          title="新建空白文稿"
        >
          <FilePlus2 size={15} />
          <span className="btn-label">新建</span>
        </button>

        <div className="menu-anchor">
          <button
            type="button"
            className={`header-btn ghost${menu === 'templates' ? ' is-active' : ''}`}
            onClick={() => onMenuChange(menu === 'templates' ? null : 'templates')}
            aria-haspopup="menu"
            aria-expanded={menu === 'templates'}
            title="载入示例模板"
          >
            <LayoutTemplate size={15} />
            <span className="btn-label">模板</span>
            <ChevronDown size={13} className="btn-chevron" aria-hidden="true" />
          </button>
          {menu === 'templates' && (
            <div className="popover template-popover" role="menu" aria-label="示例模板">
              <div className="popover-head">
                <strong>从一个场景开始</strong>
                <span>选择模板会替换当前内容，仍可用 Ctrl+Z 撤销。</span>
              </div>
              <div className="template-list">
                {examples.map((example) => {
                  const active = content === example.content;
                  return (
                    <button
                      key={example.id}
                      type="button"
                      role="menuitem"
                      className={`template-item${active ? ' is-active' : ''}`}
                      onClick={() => dismissThen(() => onLoadExample(example))}
                    >
                      <span
                        className="template-swatch"
                        style={{
                          background: `linear-gradient(135deg, ${example.swatch[0]}, ${example.swatch[1]} 55%, ${example.swatch[2]})`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="template-copy">
                        <strong>{example.name}</strong>
                        <span>{example.description}</span>
                      </span>
                      {active && <Check size={15} className="template-check" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="menu-anchor">
          <button
            type="button"
            className={`header-btn primary${menu === 'export' ? ' is-active' : ''}`}
            onClick={() => onMenuChange(menu === 'export' ? null : 'export')}
            aria-haspopup="menu"
            aria-expanded={menu === 'export'}
          >
            <Download size={15} />
            <span>导出</span>
            <ChevronDown size={13} className="btn-chevron" aria-hidden="true" />
          </button>
          {menu === 'export' && (
            <div className="popover export-popover" role="menu" aria-label="导出与导入">
              <div className="popover-head">
                <strong>导出与分享</strong>
                <span>把作品带到你的服务器或资源包里。</span>
              </div>
              <div className="menu-group-label">下载文件</div>
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('download-txt'))}>
                <span className="menu-icon"><FileText size={16} /></span>
                <span className="menu-copy"><strong>MiniMessage 源文件</strong><small>UTF-8 纯文本 · .txt</small></span>
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('download-json'))}>
                <span className="menu-icon"><FileJson size={16} /></span>
                <span className="menu-copy"><strong>预览组件 JSON</strong><small>逐段展开的现代文本组件 · .json</small></span>
              </button>
              <div className="menu-divider" />
              <div className="menu-group-label">复制</div>
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('copy-source'))}>
                <span className="menu-icon"><Copy size={15} /></span>
                <span className="menu-copy"><strong>复制 MiniMessage</strong></span>
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('copy-plain'))}>
                <span className="menu-icon"><Copy size={15} /></span>
                <span className="menu-copy"><strong>复制纯文本</strong></span>
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('copy-json'))}>
                <span className="menu-icon"><Copy size={15} /></span>
                <span className="menu-copy"><strong>复制组件 JSON</strong></span>
              </button>
              <div className="menu-divider" />
              <button type="button" role="menuitem" className="menu-item" onClick={() => dismissThen(() => onExport('import'))}>
                <span className="menu-icon"><FileInput size={16} /></span>
                <span className="menu-copy"><strong>导入本地文件…</strong><small>支持 .txt / .mm 文本文件</small></span>
              </button>
            </div>
          )}
        </div>
      </div>

      {menu && (
        <div
          className="popover-backdrop"
          onClick={() => onMenuChange(null)}
          aria-hidden="true"
        />
      )}
    </header>
  );
}
