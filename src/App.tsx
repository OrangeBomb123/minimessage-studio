import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EditorPanel } from './components/EditorPanel';
import { Header, type ExportAction, type HeaderMenu, type SaveState } from './components/Header';
import { HelpModal } from './components/HelpModal';
import { PreviewPanel } from './components/PreviewPanel';
import { Sidebar } from './components/Sidebar';
import type { EditorCursor, EditorHandle, EditorHistory } from './components/CodeEditor';
import type { TagDoc } from './lib/catalog';
import { MESSAGE_EXAMPLES, WELCOME_EXAMPLE, type MessageExample } from './lib/examples';
import { componentJsonToString } from './lib/export';
import { parseMiniMessage, type Diagnostic } from './lib/parser';
import { renderParsed } from './lib/render';

const STORAGE_KEY = 'minimessage-studio:workspace:v1';
const DEFAULT_TITLE = '欢迎使用 MiniMessage';

interface PersistedWorkspace {
  content: string;
  title: string;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

function readStoredWorkspace(): PersistedWorkspace {
  const fallback: PersistedWorkspace = {
    content: WELCOME_EXAMPLE.content,
    title: DEFAULT_TITLE,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'content' in parsed &&
      'title' in parsed &&
      typeof parsed.content === 'string' &&
      typeof parsed.title === 'string'
    ) {
      return {
        content: parsed.content,
        title: parsed.title.trim() || DEFAULT_TITLE,
      };
    }
  } catch {
    // Storage can be unavailable on strict file:// origins or in private modes.
  }
  return fallback;
}

function fallbackCopy(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-1000px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  textarea.remove();
  return ok;
}

function safeFileName(title: string): string {
  const sanitized = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return sanitized || 'minimessage';
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TOAST_ICON = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
} as const;

export default function App() {
  const [initial] = useState<PersistedWorkspace>(readStoredWorkspace);
  const [doc, setDoc] = useState(initial.content);
  const [title, setTitle] = useState(initial.title);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [cursor, setCursor] = useState<EditorCursor>({ line: 1, column: 1 });
  const [history, setHistory] = useState<EditorHistory>({ canUndo: false, canRedo: false });
  const [menu, setMenu] = useState<HeaderMenu>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const editorRef = useRef<EditorHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);

  const parsed = useMemo(() => parseMiniMessage(doc), [doc]);
  const rendered = useMemo(() => renderParsed(parsed), [parsed]);

  const notify = useCallback(
    (message: string, tone: ToastState['tone'] = 'success') => {
      toastIdRef.current += 1;
      setToast({ id: toastIdRef.current, message, tone });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3200);
    },
    [],
  );

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  // Persist the current draft with a short debounce so typing stays smooth.
  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ content: doc, title }));
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
      saveTimerRef.current = null;
    }, 320);
    saveTimerRef.current = timer;
    return () => window.clearTimeout(timer);
  }, [doc, title]);

  const saveNow = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ content: doc, title }));
      setSaveState('saved');
      notify('文稿已保存到本机', 'success');
    } catch {
      setSaveState('error');
      notify('无法写入本地存储，请先导出文件备份。', 'warning');
    }
  }, [doc, title, notify]);

  const copyText = useCallback(
    async (text: string, successMessage: string) => {
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) ok = fallbackCopy(text);
      if (ok) notify(successMessage, 'success');
      else notify('复制失败，请检查剪贴板权限，或手动选中文本后复制。', 'warning');
    },
    [notify],
  );

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  useEffect(() => {
    document.title = `${title.trim() || '未命名消息'} · MiniMessage Studio`;
  }, [title]);

  const onDocChange = useCallback((value: string) => setDoc(value), []);
  const onCursor = useCallback((value: EditorCursor) => setCursor(value), []);
  const onHistory = useCallback((value: EditorHistory) => setHistory(value), []);
  const onSave = useCallback(() => saveNow(), [saveNow]);

  const insertDoc = useCallback((tagDoc: TagDoc) => {
    editorRef.current?.insertDoc(tagDoc);
    setSidebarOpen(false);
  }, []);

  const insertColor = useCallback((name: string, hex: string, label: string) => {
    editorRef.current?.insertColor(name, hex, label);
    setSidebarOpen(false);
  }, []);

  const openHelp = useCallback(() => {
    setMenu(null);
    setSidebarOpen(false);
    setToast(null);
    setHelpOpen(true);
  }, []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);

  const loadExample = useCallback(
    (example: MessageExample) => {
      editorRef.current?.replaceAll(example.content);
      setTitle(example.id === 'welcome' ? DEFAULT_TITLE : example.name);
      notify(`已载入「${example.name}」模板，按 Ctrl+Z 可以撤销`, 'info');
    },
    [notify],
  );

  const handleExport = useCallback(
    (action: ExportAction) => {
      const base = safeFileName(title);
      switch (action) {
        case 'download-txt':
          downloadFile(`${base}.txt`, doc, 'text/plain;charset=utf-8');
          notify(`已下载 ${base}.txt`, 'success');
          break;
        case 'download-json':
          downloadFile(`${base}.json`, componentJsonToString(rendered), 'application/json;charset=utf-8');
          notify(`已下载 ${base}.json`, 'success');
          break;
        case 'copy-source':
          void copyText(doc, '已复制 MiniMessage 源文本');
          break;
        case 'copy-plain':
          void copyText(rendered.plainText, '已复制纯文本');
          break;
        case 'copy-json':
          void copyText(componentJsonToString(rendered), '已复制组件 JSON');
          break;
        case 'import':
          fileInputRef.current?.click();
          break;
      }
    },
    [copyText, doc, notify, rendered, title],
  );

  const requestNew = useCallback(() => {
    setMenu(null);
    if (doc.trim().length === 0) {
      editorRef.current?.replaceAll('');
      setTitle('未命名消息');
      notify('已经是空白文稿', 'info');
      return;
    }
    setConfirmOpen(true);
  }, [doc, notify]);

  const confirmNew = useCallback(() => {
    setConfirmOpen(false);
    editorRef.current?.replaceAll('');
    setTitle('未命名消息');
    notify('已新建空白文稿，按 Ctrl+Z 可以恢复刚才的内容', 'info');
  }, [notify]);

  const handleImportFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        notify('文件大于 2 MB，请拆分后再导入。', 'warning');
        return;
      }
      try {
        const text = await file.text();
        editorRef.current?.replaceAll(text);
        const name = file.name
          .replace(/\.mm\.txt$/i, '')
          .replace(/\.[^.]+$/, '')
          .trim();
        setTitle(name || '导入的文稿');
        notify(`已导入「${file.name}」，按 Ctrl+Z 可以撤销`, 'success');
      } catch {
        notify('读取文件失败，请确认它是一个文本文件。', 'warning');
      }
    },
    [notify],
  );

  const handleDiagnosticClick = useCallback((diagnostic: Diagnostic) => {
    editorRef.current?.jumpTo(diagnostic.from, diagnostic.to);
  }, []);

  const jumpTo = useCallback((from: number, to: number) => {
    editorRef.current?.jumpTo(from, to);
  }, []);

  const ToastIcon = toast ? TOAST_ICON[toast.tone] : null;

  return (
    <div className="app">
      <h1 className="sr-only">MiniMessage Studio — MiniMessage 文本编辑工坊</h1>
      <Header
        title={title}
        content={doc}
        saveState={saveState}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        sidebarOpen={sidebarOpen}
        menu={menu}
        examples={MESSAGE_EXAMPLES}
        onTitleChange={setTitle}
        onUndo={() => editorRef.current?.undo()}
        onRedo={() => editorRef.current?.redo()}
        onNew={requestNew}
        onToggleSidebar={() => setSidebarOpen((value) => !value)}
        onMenuChange={setMenu}
        onLoadExample={loadExample}
        onExport={handleExport}
      />

      <main className={`workspace${sidebarOpen ? ' sidebar-is-open' : ''}`}>
        <Sidebar
          mobileOpen={sidebarOpen}
          onInsertDoc={insertDoc}
          onInsertColor={insertColor}
          onOpenHelp={openHelp}
        />
        {sidebarOpen && (
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="关闭素材库"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <EditorPanel
          editorRef={editorRef}
          initialDoc={initial.content}
          cursor={cursor}
          stats={parsed.stats}
          sourceLength={Array.from(doc).length}
          visibleLength={Array.from(rendered.plainText).length}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onDocChange={onDocChange}
          onCursor={onCursor}
          onHistory={onHistory}
          onSave={onSave}
        />

        <PreviewPanel
          parsed={parsed}
          rendered={rendered}
          onCopySource={() => void copyText(doc, '已复制 MiniMessage 源文本')}
          onCopyPlain={() => void copyText(rendered.plainText, '已复制纯文本')}
          onDiagnosticClick={handleDiagnosticClick}
          onJump={jumpTo}
          onNotify={notify}
          copyText={(text, message) => void copyText(text, message)}
        />
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.mm,.minimessage,text/plain"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void handleImportFile(event)}
      />

      {toast && ToastIcon && (
        <div className="toast-viewport" aria-live="polite" aria-atomic="true">
          <div key={toast.id} className={`toast is-${toast.tone}`} role="status">
            <ToastIcon size={16} aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <HelpModal open={helpOpen} onClose={closeHelp} copyText={(text, message) => void copyText(text, message)} />

      <ConfirmDialog
        open={confirmOpen}
        title="新建空白文稿？"
        description="当前草稿会被清空并替换为空白文档。本地自动保存的草稿也会更新，不过你仍然可以用 Ctrl+Z 恢复刚才的内容。"
        confirmLabel="新建空白文稿"
        onConfirm={confirmNew}
        onCancel={closeConfirm}
      />
    </div>
  );
}
