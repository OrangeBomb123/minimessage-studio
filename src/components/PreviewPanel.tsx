import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Copy,
  Expand,
  Info,
  ListTree,
  Minimize2,
  MonitorPlay,
  Mountain,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import {
  offsetToLineColumn,
  type Diagnostic,
  type HoverSpec,
  type MMNode,
  type ParseResult,
} from '../lib/parser';
import {
  describeClick,
  renderMiniMessage,
  type RenderResult,
} from '../lib/render';
import {
  entityDisplayName,
  itemColor,
  itemDisplayName,
} from '../lib/tag-meta';
import { MessageRuns } from './MessageRuns';
import { PixelHead, PixelHeart, PixelItem, type PixelKind } from './PixelArt';

type PreviewMode = 'scene' | 'canvas';
type InspectorTab = 'diagnostics' | 'structure';

interface PreviewPanelProps {
  parsed: ParseResult;
  rendered: RenderResult;
  onCopySource: () => void;
  onCopyPlain: () => void;
  onDiagnosticClick: (diagnostic: Diagnostic) => void;
  onJump: (from: number, to: number) => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'warning') => void;
  copyText: (text: string, label: string) => void;
}

interface HoverTipState {
  hover: HoverSpec;
  anchor: DOMRect;
}

/* -------------------------------------------------------------------------- */
/*                               Scene backdrop                               */
/* -------------------------------------------------------------------------- */

const STARS = Array.from({ length: 58 }, (_, index) => {
  const x = (index * 197 + 43) % 800;
  const y = (index * index * 53 + 31) % 238;
  const radius = index % 9 === 0 ? 1.5 : index % 4 === 0 ? 1.05 : 0.7;
  const opacity = 0.28 + ((index * 37) % 55) / 100;
  return { x, y, radius, opacity };
});

const MOON_ROWS = [
  '..#####..',
  '.#######.',
  '#########',
  '####.####',
  '#########',
  '###.#####',
  '#########',
  '.#######.',
  '..#####..',
];

const FIREFLIES: [number, number][] = [
  [115, 282],
  [162, 322],
  [252, 302],
  [298, 334],
  [74, 328],
  [374, 286],
  [422, 314],
  [546, 276],
];

function SceneBackdrop() {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string) => `${uid}-${name}`;

  return (
    <svg
      className="scene-art"
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050d1e" />
          <stop offset="0.45" stopColor="#142958" />
          <stop offset="0.7" stopColor="#2e4b82" />
          <stop offset="1" stopColor="#0b1729" />
        </linearGradient>
        <radialGradient id={id('glow')}>
          <stop offset="0" stopColor="#ffedc2" stopOpacity="0.5" />
          <stop offset="0.42" stopColor="#ffe2a1" stopOpacity="0.15" />
          <stop offset="1" stopColor="#ffe2a1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1e426e" />
          <stop offset="0.4" stopColor="#102747" />
          <stop offset="1" stopColor="#07111f" />
        </linearGradient>
        <radialGradient id={id('vignette')} cx="0.5" cy="0.42" r="0.78">
          <stop offset="0.45" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.55" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill={`url(#${id('sky')})`} />
      <g fill="#d5e6ff">
        {STARS.map((star, index) => (
          <circle
            key={index}
            cx={star.x}
            cy={star.y}
            r={star.radius}
            opacity={star.opacity}
          />
        ))}
      </g>

      <circle cx="664" cy="105" r="92" fill={`url(#${id('glow')})`} />
      <g>
        {MOON_ROWS.flatMap((row, y) =>
          Array.from(row).map((char, x) =>
            char === '#' ? (
              <rect
                key={`${x}-${y}`}
                x={632 + x * 7}
                y={68 + y * 7}
                width="7"
                height="7"
                fill={(x === 4 && y === 3) || (x === 3 && y === 5) ? '#d9c891' : '#f3e7ba'}
              />
            ) : null,
          ),
        )}
      </g>

      <g fill="#8fb1ec" opacity="0.2">
        <path d="M102 126h33v-9h25v9h39v11h-105v-8h8z" />
        <path d="M454 174h23v-8h37v8h19v-9h24v9h30v10H454v-7h6z" />
        <path d="M0 82h32V73h28v9h24v8H0z" />
        <path d="M718 190h25v-7h34v7h23v10h-82z" />
      </g>

      {/* Far mountain range */}
      <path
        d="M0 332V308H44V295H88V272H130V250H168V236H204V248H242V264H284V281H324V299H364V314H410V326H800V352H0Z"
        fill="#14284c"
      />
      {/* Mid range */}
      <path
        d="M0 345V326H58V315H108V300H156V287H196V303H250V315H304V326H356V317H410V301H460V315H516V328H580V317H632V330H696V322H800V352H0Z"
        fill="#0d2038"
      />
      {/* Near shore */}
      <path
        d="M0 354V345H84V338H150V345H220V352H304V356H430V352H520V356H800V362H0Z"
        fill="#091828"
      />

      <rect y="350" width="800" height="150" fill={`url(#${id('water')})`} />
      <g fill="#f3e6b5">
        <rect x="630" y="358" width="68" height="3" opacity="0.26" />
        <rect x="642" y="367" width="46" height="2.5" opacity="0.21" />
        <rect x="622" y="379" width="84" height="2.5" opacity="0.16" />
        <rect x="650" y="393" width="34" height="2" opacity="0.16" />
        <rect x="611" y="410" width="98" height="2" opacity="0.11" />
        <rect x="656" y="430" width="26" height="2" opacity="0.1" />
      </g>
      <g fill="#a9c9ff" opacity="0.11">
        <rect x="64" y="370" width="172" height="1.5" />
        <rect x="92" y="382" width="122" height="1.5" />
        <rect x="40" y="397" width="190" height="1.5" />
        <rect x="128" y="416" width="156" height="1.5" />
        <rect x="72" y="439" width="222" height="1.5" />
        <rect x="408" y="372" width="140" height="1.5" />
        <rect x="456" y="390" width="148" height="1.5" />
        <rect x="420" y="412" width="124" height="1.5" />
        <rect x="478" y="436" width="152" height="1.5" />
        <rect x="284" y="458" width="186" height="1.5" />
      </g>

      {/* Foreground spruce silhouettes on the right */}
      <g fill="#071522">
        <rect x="736" y="280" width="10" height="72" />
        <rect x="710" y="280" width="62" height="10" />
        <rect x="718" y="263" width="46" height="17" />
        <rect x="726" y="244" width="30" height="19" />
        <rect x="734" y="226" width="14" height="18" />
        <rect x="782" y="300" width="7" height="52" />
        <rect x="764" y="302" width="44" height="8" />
        <rect x="770" y="288" width="32" height="14" />
        <rect x="778" y="272" width="16" height="16" />
      </g>
      <g fill="#06111c">
        <rect x="0" y="344" width="92" height="10" />
        <rect x="0" y="331" width="56" height="13" />
        <rect x="0" y="317" width="30" height="14" />
      </g>

      <g>
        {FIREFLIES.map(([x, y], index) => (
          <g key={index}>
            <circle cx={x} cy={y} r="6" fill="#ffd76a" opacity="0.1" />
            <circle cx={x} cy={y} r="1.7" fill="#ffe08a" opacity="0.85" />
          </g>
        ))}
      </g>

      <rect width="800" height="500" fill={`url(#${id('vignette')})`} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Hotbar                                   */
/* -------------------------------------------------------------------------- */

const HOTBAR_ITEMS: Array<PixelKind | null> = [
  'diamond_sword',
  'grass_block',
  'diamond',
  'apple',
  'torch',
  null,
  null,
  null,
  null,
];

function Hotbar() {
  return (
    <div className="hotbar-wrap" aria-hidden="true">
      <div className="hud-hearts">
        {Array.from({ length: 10 }, (_, index) => (
          <PixelHeart key={index} filled={index < 8} />
        ))}
      </div>
      <div className="hotbar">
        {HOTBAR_ITEMS.map((kind, index) => (
          <div key={index} className={`hotbar-slot${index === 0 ? ' is-selected' : ''}`}>
            {kind && <PixelItem kind={kind} size={22} />}
          </div>
        ))}
      </div>
      <div className="xp-track">
        <span className="xp-fill" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Hover tooltips                               */
/* -------------------------------------------------------------------------- */

const TOOLTIP_PIXEL_ITEMS = new Set(['diamond_sword', 'grass_block', 'diamond', 'apple', 'torch']);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function HoverTooltipContent({ hover }: { hover: HoverSpec }) {
  if (hover.action === 'show_text') {
    return <TooltipText text={hover.text} />;
  }

  if (hover.action === 'show_item') {
    const key = hover.itemType.replace(/^minecraft:/, '');
    return (
      <div className="tooltip-item">
        <div className="tooltip-item-art" style={{ background: `${itemColor(hover.itemType)}22` }}>
          {TOOLTIP_PIXEL_ITEMS.has(key) ? (
            <PixelItem kind={key as PixelKind} size={36} />
          ) : (
            <span className="tooltip-item-glyph" style={{ color: itemColor(hover.itemType) }}>
              {itemDisplayName(hover.itemType).slice(0, 1)}
            </span>
          )}
        </div>
        <div className="tooltip-item-copy">
          <strong className="tooltip-item-name">{itemDisplayName(hover.itemType)}</strong>
          <span className="tooltip-item-count">
            {key} · ×{hover.count}
          </span>
          {hover.extras && <span className="tooltip-item-extras">{hover.extras}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="tooltip-entity">
      <div className="tooltip-entity-avatar">
        <PixelHead target={hover.name ?? hover.entityType} size={35} />
      </div>
      <div className="tooltip-entity-copy">
        <strong>{hover.name || entityDisplayName(hover.entityType)}</strong>
        <span>{entityDisplayName(hover.entityType)}</span>
        <code>{hover.uuid}</code>
      </div>
    </div>
  );
}

function TooltipText({ text }: { text: string }) {
  const tooltipRendered = useMemo(() => renderMiniMessageSafe(text), [text]);
  return (
    <div className="tooltip-text">
      <MessageRuns runs={tooltipRendered.runs} interactive={false} />
    </div>
  );
}

/** Hover text is user-authored MiniMessage, so guard against pathological nesting. */
function renderMiniMessageSafe(source: string): RenderResult {
  try {
    return renderMiniMessage(source);
  } catch {
    return {
      runs: [
        {
          text: '提示内容无法解析',
          style: {
            color: '#FF8A8A',
            bold: false,
            italic: false,
            underlined: false,
            strikethrough: false,
            obfuscated: false,
            shadow: null,
            font: null,
            click: null,
            hover: null,
            insertion: null,
            placeholder: null,
            placeholderMeta: null,
          },
        },
      ],
      plainText: '提示内容无法解析',
    };
  }
}

function HoverTooltip({ state }: { state: HoverTipState }) {
  const width = Math.min(330, window.innerWidth - 24);
  const anchor = state.anchor;
  const center = anchor.left + anchor.width / 2;
  const left = clamp(center, width / 2 + 12, window.innerWidth - width / 2 - 12);
  const above = anchor.top > 180;
  const top = above ? Math.max(10, anchor.top - 10) : anchor.bottom + 10;
  const style: CSSProperties = {
    left,
    top,
    width: 'max-content',
    maxWidth: width,
    transform: above ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
    transformOrigin: above ? 'center bottom' : 'center top',
  };

  return createPortal(
    <div
      className={`hover-tooltip${above ? ' is-above' : ' is-below'}`}
      style={style}
      role="tooltip"
    >
      <HoverTooltipContent hover={state.hover} />
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*                             Diagnostics & tree                             */
/* -------------------------------------------------------------------------- */

const SEVERITY_ICON = {
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
} as const;

function DiagnosticList({
  diagnostics,
  source,
  onDiagnosticClick,
}: {
  diagnostics: Diagnostic[];
  source: string;
  onDiagnosticClick: (diagnostic: Diagnostic) => void;
}) {
  if (diagnostics.length === 0) {
    return (
      <div className="empty-inspector">
        <div className="empty-inspector-icon">
          <CheckCircle2 size={21} />
        </div>
        <div>
          <strong>语法检查通过</strong>
          <p>没有发现需要处理的问题，可以放心复制或导出。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="diag-list">
      {diagnostics.map((diagnostic) => {
        const Icon = SEVERITY_ICON[diagnostic.severity];
        const position = offsetToLineColumn(source, diagnostic.from);
        const severityLabel =
          diagnostic.severity === 'error'
            ? '错误'
            : diagnostic.severity === 'warning'
              ? '警告'
              : '提示';
        return (
          <button
            type="button"
            key={diagnostic.id}
            className={`diag-item is-${diagnostic.severity}`}
            onClick={() => onDiagnosticClick(diagnostic)}
            title="点击定位到编辑器中的位置"
          >
            <span className="diag-icon">
              <Icon size={15} />
            </span>
            <span className="diag-copy">
              <span className="diag-message">{diagnostic.message}</span>
              {diagnostic.hint && <span className="diag-hint">{diagnostic.hint}</span>}
              <span className="diag-meta">
                {severityLabel} · 第 {position.line} 行，第 {position.column} 列
              </span>
            </span>
            <ChevronRight className="diag-arrow" size={14} />
          </button>
        );
      })}
    </div>
  );
}

function textPreview(value: string): string {
  const normalized = value.replace(/\r?\n/g, '↵').replace(/\t/g, '⇥');
  return normalized.length > 0 ? normalized : '␀';
}

function TreeElement({
  node,
  onJump,
}: {
  node: MMNode;
  onJump: (from: number, to: number) => void;
}) {
  if (node.type === 'text') {
    return (
      <button
        type="button"
        className="tree-row tree-text-row"
        onClick={() => onJump(node.from, node.to)}
        title={node.value}
      >
        <span className="tree-text">{textPreview(node.value)}</span>
      </button>
    );
  }

  return (
    <div className="tree-branch">
      <button
        type="button"
        className={`tree-row tree-tag-row cat-${node.tag}`}
        onClick={() => onJump(node.from, node.to)}
        title={node.args.length > 0 ? `<${node.rawName}:${node.args.join(':')}>` : `<${node.rawName}>`}
      >
        <span className="tree-tag">
          &lt;{node.rawName}
          {node.args.length > 0 && (
            <span className="tree-args">:{node.args.join(':')}</span>
          )}
          &gt;
        </span>
        {node.autoClosed && !node.closeFrom && (
          <span className="tree-flag">自动闭合</span>
        )}
      </button>
      {node.children.length > 0 && (
        <div className="tree-children">
          {node.children.map((child, index) => (
            <TreeElement key={index} node={child} onJump={onJump} />
          ))}
        </div>
      )}
    </div>
  );
}

function StructureTree({
  root,
  onJump,
}: {
  root: MMNode[];
  onJump: (from: number, to: number) => void;
}) {
  if (root.length === 0) {
    return (
      <div className="empty-inspector is-quiet">
        <div className="empty-inspector-icon">
          <ListTree size={20} />
        </div>
        <div>
          <strong>还没有标签结构</strong>
          <p>输入标签后，这里会按嵌套层级展示它。</p>
        </div>
      </div>
    );
  }
  return (
    <div className="tree-root">
      {root.map((node, index) => (
        <TreeElement key={index} node={node} onJump={onJump} />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Preview panel                               */
/* -------------------------------------------------------------------------- */

export function PreviewPanel({
  parsed,
  rendered,
  onCopySource,
  onCopyPlain,
  onDiagnosticClick,
  onJump,
  onNotify,
  copyText,
}: PreviewPanelProps) {
  const [mode, setMode] = useState<PreviewMode>('scene');
  const [tab, setTab] = useState<InspectorTab>('diagnostics');
  const [expanded, setExpanded] = useState(false);
  const [hoverTip, setHoverTip] = useState<HoverTipState | null>(null);

  const counts = useMemo(() => {
    let errors = 0;
    let warnings = 0;
    let infos = 0;
    for (const item of parsed.diagnostics) {
      if (item.severity === 'error') errors += 1;
      else if (item.severity === 'warning') warnings += 1;
      else infos += 1;
    }
    return { errors, warnings, infos, total: parsed.diagnostics.length };
  }, [parsed.diagnostics]);

  useEffect(() => {
    if (!expanded) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [expanded]);

  useEffect(() => {
    setHoverTip(null);
  }, [mode, expanded, tab]);

  const handleClickEvent = (click: NonNullable<RenderResult['runs'][number]['style']['click']>) => {
    switch (click.action) {
      case 'open_url': {
        try {
          const url = new URL(click.value);
          if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) {
            onNotify('预览只允许打开 http、https 或 mailto 链接。', 'warning');
            return;
          }
          window.open(url.href, '_blank', 'noopener,noreferrer');
          onNotify(`已打开链接：${url.href}`, 'info');
        } catch {
          onNotify(`链接格式无效：${click.value}`, 'warning');
        }
        break;
      }
      case 'copy_to_clipboard':
        copyText(click.value, `已复制到剪贴板：${click.value}`);
        break;
      case 'suggest_command':
        copyText(click.value, `已复制建议命令，可粘贴到聊天栏：${click.value}`);
        break;
      case 'run_command':
        onNotify(`预览模拟「执行命令」：${click.value}（没有发送到服务器）`, 'info');
        break;
      case 'change_page':
        onNotify(`预览模拟「翻到第 ${click.value} 页」`, 'info');
        break;
      case 'open_file':
      case 'custom': {
        const info = describeClick(click);
        onNotify(`预览模拟「${info.label}」：${click.value}`, 'info');
        break;
      }
    }
  };

  const handleInsert = (text: string) => {
    copyText(text, `已复制插入文本：${text}（模拟 Shift + 点击）`);
  };

  const tabBadge = counts.errors + counts.warnings + counts.infos;
  const badgeTone =
    counts.errors > 0 ? 'error' : counts.warnings > 0 ? 'warning' : 'info';

  return (
    <section
      className={`panel preview-panel${expanded ? ' is-expanded' : ''}`}
      aria-label="实时预览"
    >
      <header className="panel-head preview-head">
        <div className="panel-heading">
          <span className="heading-icon preview-icon">
            <MonitorPlay size={15} />
          </span>
          <h2>实时预览</h2>
          <span className="live-pill">
            <span className="live-dot" />
            LIVE
          </span>
        </div>
        <div className="preview-tools">
          <div className="segmented" role="group" aria-label="预览外观">
            <button
              type="button"
              className={mode === 'scene' ? 'is-active' : ''}
              onClick={() => setMode('scene')}
              aria-pressed={mode === 'scene'}
              title="游戏内场景外观"
            >
              <Mountain size={12} />
              <span>场景</span>
            </button>
            <button
              type="button"
              className={mode === 'canvas' ? 'is-active' : ''}
              onClick={() => setMode('canvas')}
              aria-pressed={mode === 'canvas'}
              title="干净的纯净画布"
            >
              <Square size={11} />
              <span>画布</span>
            </button>
          </div>
          <button
            type="button"
            className="icon-btn subtle-icon"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? '退出沉浸预览' : '展开实时预览'}
            title={expanded ? '退出沉浸预览 (Esc)' : '展开实时预览'}
          >
            {expanded ? <Minimize2 size={15} /> : <Expand size={15} />}
          </button>
        </div>
      </header>

      <div className={`preview-stage is-${mode}`}>
        {mode === 'scene' && <SceneBackdrop />}
        <div className="stage-badge">
          {mode === 'scene' ? <Mountain size={11} /> : <Square size={10} />}
          {mode === 'scene' ? '游戏内预览' : '纯净画布'}
        </div>
        {mode === 'scene' && (
          <div className="stage-signature">悬停查看提示 · 点击测试交互</div>
        )}

        <div className="chat-layer">
          <div
            className={`chat-box${rendered.runs.length === 0 ? ' is-empty' : ''}`}
            onScroll={() => setHoverTip(null)}
          >
            {rendered.runs.length === 0 ? (
              <div className="preview-empty">
                <span className="preview-empty-prompt">&gt;_</span>
                <span>开始输入，预览会出现在这里。</span>
              </div>
            ) : (
              <>
                <MessageRuns
                  runs={rendered.runs}
                  onClick={handleClickEvent}
                  onInsert={handleInsert}
                  onHoverStart={(hover, anchor) => setHoverTip({ hover, anchor })}
                  onHoverEnd={() => setHoverTip(null)}
                />
                <span className="preview-caret" aria-hidden="true" />
              </>
            )}
          </div>
        </div>

        {mode === 'scene' && <Hotbar />}
      </div>

      <div className="inspector">
        <div className="inspector-tabs" role="tablist" aria-label="检查器">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'diagnostics'}
            className={`inspector-tab${tab === 'diagnostics' ? ' is-active' : ''}`}
            onClick={() => setTab('diagnostics')}
          >
            <ShieldCheck size={14} />
            诊断
            {tabBadge > 0 && (
              <span className={`tab-badge is-${badgeTone}`}>{tabBadge}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'structure'}
            className={`inspector-tab${tab === 'structure' ? ' is-active' : ''}`}
            onClick={() => setTab('structure')}
          >
            <ListTree size={14} />
            标签结构
          </button>
          <span className="inspector-count">
            {parsed.stats.tagCount} 个标签 · {rendered.plainText.length} 字符
          </span>
        </div>
        <div className="inspector-body" role="tabpanel">
          {tab === 'diagnostics' ? (
            <DiagnosticList
              diagnostics={parsed.diagnostics}
              source={parsed.source}
              onDiagnosticClick={onDiagnosticClick}
            />
          ) : (
            <StructureTree root={parsed.root.children} onJump={onJump} />
          )}
        </div>
      </div>

      <footer className="preview-footer">
        <button type="button" className="copy-btn is-primary" onClick={onCopySource}>
          <Copy size={14} />
          复制 MiniMessage
        </button>
        <button type="button" className="copy-btn" onClick={onCopyPlain}>
          <Copy size={14} />
          复制纯文本
        </button>
      </footer>

      {hoverTip && <HoverTooltip state={hoverTip} />}
    </section>
  );
}
