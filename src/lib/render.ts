import { clamp01, rainbowColor, sampleGradient, type RGB } from './colors';
import {
  parseMiniMessage,
  type ClickSpec,
  type DynamicSpec,
  type ElementNode,
  type HoverSpec,
  type MMNode,
  type ParseResult,
  type RootNode,
  type TagPayload,
} from './parser';
import {
  DEFAULT_KEY_LABELS,
  DEFAULT_TRANSLATIONS,
  ITEM_COLORS,
  KEY_LABEL_ALIASES,
} from './tag-meta';

export type PlaceholderKind =
  | 'key'
  | 'lang'
  | 'selector'
  | 'score'
  | 'nbt'
  | 'sprite'
  | 'head';

export interface RenderStyle {
  color: string;
  bold: boolean;
  italic: boolean;
  underlined: boolean;
  strikethrough: boolean;
  obfuscated: boolean;
  shadow: string | null;
  font: string | null;
  click: ClickSpec | null;
  hover: HoverSpec | null;
  insertion: string | null;
  placeholder: PlaceholderKind | null;
  placeholderMeta: string | null;
}

export interface RenderRun {
  text: string;
  style: RenderStyle;
}

export interface RenderResult {
  runs: RenderRun[];
  plainText: string;
}

export const DEFAULT_SHADOW = 'rgba(0, 0, 0, 0.80)';

const BASE_STYLE: RenderStyle = {
  color: '#FFFFFF',
  bold: false,
  italic: false,
  underlined: false,
  strikethrough: false,
  obfuscated: false,
  shadow: DEFAULT_SHADOW,
  font: null,
  click: null,
  hover: null,
  insertion: null,
  placeholder: null,
  placeholderMeta: null,
};

interface DynamicContext {
  spec: DynamicSpec;
  start: number;
  length: number;
}

interface RenderState {
  style: RenderStyle;
  dynamicStack: DynamicContext[];
  colorSource: 'explicit' | 'dynamic';
  index: number;
}

function cloneStyle(style: RenderStyle, patch: Partial<RenderStyle>): RenderStyle {
  return { ...style, ...patch };
}

function baseStyle(): RenderStyle {
  return { ...BASE_STYLE };
}

/** Rough visible character count used for gradient and rainbow positioning. */
function countChars(text: string): number {
  return Array.from(text).length;
}

function countVisible(nodes: MMNode[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.type === 'text') {
      total += countChars(node.value);
      continue;
    }
    if (placeholderText(node.payload) !== null) {
      total += countChars(placeholderText(node.payload) ?? '');
    }
    total += countVisible(node.children);
  }
  return total;
}

function keyLabel(key: string): string {
  const normalized = KEY_LABEL_ALIASES[key] ?? key;
  return DEFAULT_KEY_LABELS[normalized] ?? key;
}

function translate(key: string, args: string[]): string | null {
  const template = DEFAULT_TRANSLATIONS[key];
  if (!template) return null;
  // Arguments can themselves be MiniMessage components. The inline preview
  // keeps the translation layout and uses each argument's visible text.
  const plainArgs = args.map((arg) => {
    if (!arg.includes('<') && !arg.includes('\\')) return arg;
    try {
      return renderMiniMessage(arg).plainText;
    } catch {
      return arg;
    }
  });
  let next = template;
  let positional = 1;
  // Support both %s and explicit %1$s style placeholders.
  next = next.replace(/%(\d+)\$s/g, (match, index: string) => {
    const value = plainArgs[Number(index) - 1];
    return value !== undefined ? value : match;
  });
  next = next.replace(/%s/g, (match) => {
    const value = plainArgs[positional - 1];
    positional += 1;
    return value !== undefined ? value : match;
  });
  return next;
}

interface PlaceholderInfo {
  kind: PlaceholderKind;
  text: string;
  meta: string;
}

function getPlaceholder(payload: TagPayload): PlaceholderInfo | null {
  switch (payload.kind) {
    case 'key':
      return { kind: 'key', text: keyLabel(payload.key), meta: payload.key };
    case 'lang': {
      if (!payload.key) return null;
      const translated = translate(payload.key, payload.args);
      const text = translated ?? payload.fallback ?? payload.key;
      return { kind: 'lang', text, meta: payload.key };
    }
    case 'selector':
      if (!payload.selector) return null;
      return { kind: 'selector', text: payload.selector, meta: payload.selector };
    case 'score':
      if (!payload.holder && !payload.objective) return null;
      return { kind: 'score', text: `${payload.holder} · ${payload.objective}`, meta: payload.objective };
    case 'nbt':
      if (!payload.id || !payload.path) return null;
      return { kind: 'nbt', text: `NBT · ${payload.id} → ${payload.path}`, meta: payload.raw };
    case 'sprite':
      if (!payload.sprite) return null;
      return { kind: 'sprite', text: payload.raw || payload.sprite, meta: payload.raw };
    case 'head':
      if (!payload.target) return null;
      return { kind: 'head', text: payload.target, meta: payload.target };
    default:
      return null;
  }
}

function placeholderText(payload: TagPayload): string | null {
  return getPlaceholder(payload)?.text ?? null;
}

function dynamicColorAt(spec: DynamicSpec, progress: number): string {
  switch (spec.type) {
    case 'gradient':
      return rgbToCss(sampleGradient(spec.colors, clamp01(progress + spec.phase * 0.5)));
    case 'pride':
      return rgbToCss(sampleGradient(spec.colors, clamp01(progress + spec.phase * 0.5)));
    case 'rainbow':
      return rainbowColor(progress, spec.phase, spec.reversed);
    case 'transition':
      return rgbToCss(sampleGradient(spec.colors, clamp01((spec.phase + 1) / 2)));
  }
}

function rgbToCss(rgb: RGB): string {
  const toHex = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`.toUpperCase();
}

function colorForPosition(state: RenderState): string {
  if (state.colorSource !== 'dynamic' || state.dynamicStack.length === 0) {
    return state.style.color;
  }
  const context = state.dynamicStack[state.dynamicStack.length - 1];
  if (!context || context.length <= 0) return state.style.color;
  const local = Math.max(0, Math.min(context.length - 1, state.index - context.start));
  const progress = context.length <= 1 ? 0.5 : local / (context.length - 1);
  return dynamicColorAt(context.spec, progress);
}

function hoverKey(hover: HoverSpec | null): string {
  if (!hover) return '';
  if (hover.action === 'show_text') return `text:${hover.text}`;
  if (hover.action === 'show_item') return `item:${hover.itemType}:${hover.count}:${hover.extras ?? ''}`;
  return `entity:${hover.entityType}:${hover.uuid}:${hover.name ?? ''}`;
}

function styleKey(style: RenderStyle, color: string): string {
  return [
    color,
    style.bold ? 1 : 0,
    style.italic ? 1 : 0,
    style.underlined ? 1 : 0,
    style.strikethrough ? 1 : 0,
    style.obfuscated ? 1 : 0,
    style.shadow ?? '-',
    style.font ?? '-',
    style.placeholder ?? '-',
    style.placeholderMeta ?? '-',
    style.click ? `${style.click.action}:${style.click.value}` : '-',
    hoverKey(style.hover),
    style.insertion ?? '-',
  ].join('|');
}

interface Builder {
  runs: RenderRun[];
  lastKey: string | null;
  lastStyle: RenderStyle | null;
}

function appendRun(builder: Builder, text: string, style: RenderStyle): void {
  if (!text) return;
  const key = styleKey(style, style.color);
  const last = builder.runs[builder.runs.length - 1];
  if (last && key === builder.lastKey) {
    last.text += text;
    return;
  }
  builder.runs.push({ text, style });
  builder.lastKey = key;
}

function appendText(builder: Builder, state: RenderState, text: string): void {
  if (!text) return;
  const chars = Array.from(text);
  const isDynamic = state.colorSource === 'dynamic' && state.dynamicStack.length > 0;
  const placeholder = state.style.placeholder;
  const placeholderMeta = state.style.placeholderMeta;

  if (!isDynamic && placeholder === null) {
    // Fast path for ordinary text.
    const style = cloneStyle(state.style, {
      color: state.style.color,
      placeholder: null,
      placeholderMeta: null,
    });
    appendRun(builder, text, style);
    state.index += chars.length;
    return;
  }

  for (const char of chars) {
    const color = colorForPosition(state);
    const style = { ...state.style, color, placeholder, placeholderMeta };
    if (char !== '\n') {
      appendRun(builder, char, style);
    } else {
      appendRun(builder, char, { ...style, placeholder: null, placeholderMeta: null });
    }
    state.index += 1;
  }
}

function appendPlaceholder(builder: Builder, state: RenderState, payload: TagPayload): void {
  const info = getPlaceholder(payload);
  if (!info) return;
  // Keep one placeholder in a single run so keycaps, avatars and chips are
  // never split across characters. Inside gradients the placeholder takes the
  // color at its starting position while still advancing the gradient.
  const color = colorForPosition(state);
  const style = { ...state.style, color, placeholder: info.kind, placeholderMeta: info.meta };
  appendRun(builder, info.text, style);
  state.index += Array.from(info.text).length;
}

function applySimplePayload(state: RenderState, payload: TagPayload): RenderState | null {
  switch (payload.kind) {
    case 'color':
      return { ...state, style: cloneStyle(state.style, { color: payload.hex }), colorSource: 'explicit' };
    case 'decoration':
      return {
        ...state,
        style: cloneStyle(state.style, { [payload.decoration]: payload.value } as Partial<RenderStyle>),
      };
    case 'shadow':
      return {
        ...state,
        style: cloneStyle(state.style, {
          shadow: payload.hex ? hexWithAlpha(payload.hex, payload.alpha) : null,
        }),
      };
    case 'font':
      return { ...state, style: cloneStyle(state.style, { font: payload.font }) };
    case 'click':
      return payload.event
        ? { ...state, style: cloneStyle(state.style, { click: payload.event }) }
        : null;
    case 'hover':
      return payload.event
        ? { ...state, style: cloneStyle(state.style, { hover: payload.event }) }
        : null;
    case 'insert':
      return { ...state, style: cloneStyle(state.style, { insertion: payload.text }) };
    default:
      return null;
  }
}

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function renderElement(builder: Builder, state: RenderState, node: ElementNode): void {
  const payload = node.payload;

  if (payload.kind === 'reset') {
    state.style = baseStyle();
    state.dynamicStack = [];
    state.colorSource = 'explicit';
    return;
  }

  if (payload.kind === 'invalid') {
    // Invalid tags are ignored by MiniMessage; their children still render with
    // whatever style is active around the tag.
    renderNodes(builder, state, node.children);
    return;
  }

  if (
    payload.kind === 'newline' ||
    payload.kind === 'key' ||
    payload.kind === 'lang' ||
    payload.kind === 'selector' ||
    payload.kind === 'score' ||
    payload.kind === 'nbt' ||
    payload.kind === 'sprite' ||
    payload.kind === 'head'
  ) {
    if (payload.kind === 'newline') {
      state.style = cloneStyle(state.style, { placeholder: null, placeholderMeta: null });
      appendText(builder, state, '\n');
      return;
    }
    appendPlaceholder(builder, state, payload);
    return;
  }

  if (payload.kind === 'dynamic') {
    const spec = payload.spec;
    const hasColors = spec.type === 'rainbow' || spec.colors.length > 0;
    if (!hasColors) {
      renderNodes(builder, state, node.children);
      return;
    }
    const length = countVisible(node.children);
    const previousStack = state.dynamicStack;
    const previousSource = state.colorSource;
    const previousStyle = state.style;
    state.dynamicStack = [...previousStack, { spec, start: state.index, length }];
    state.colorSource = 'dynamic';
    renderNodes(builder, state, node.children);
    state.style = previousStyle;
    state.dynamicStack = previousStack;
    state.colorSource = previousSource;
    return;
  }

  const nextState = applySimplePayload(state, payload);
  if (!nextState) {
    // A tag with invalid arguments still owns its children; render them with the
    // surrounding style, matching lenient MiniMessage behavior.
    renderNodes(builder, state, node.children);
    return;
  }

  const previousStyle = state.style;
  const previousSource = state.colorSource;
  state.style = nextState.style;
  state.colorSource = nextState.colorSource;
  renderNodes(builder, state, node.children);
  state.style = previousStyle;
  state.colorSource = previousSource;
}

function renderNodes(builder: Builder, state: RenderState, nodes: MMNode[]): void {
  for (const node of nodes) {
    if (node.type === 'text') {
      state.style = cloneStyle(state.style, { placeholder: null, placeholderMeta: null });
      appendText(builder, state, node.value);
    } else {
      renderElement(builder, state, node);
    }
  }
}

/** Flatten a parsed document into styled text runs for the live preview. */
export function renderParsed(parsed: ParseResult): RenderResult {
  const builder: Builder = { runs: [], lastKey: null, lastStyle: null };
  const state: RenderState = {
    style: baseStyle(),
    dynamicStack: [],
    colorSource: 'explicit',
    index: 0,
  };
  renderNodes(builder, state, parsed.root.children);
  return {
    runs: builder.runs,
    plainText: builder.runs.map((run) => run.text).join(''),
  };
}

/** Convenience helper for tooltips and other nested MiniMessage strings. */
export function renderMiniMessage(source: string): RenderResult {
  return renderParsed(parseMiniMessage(source));
}

/** Turn a MiniMessage string into plain text, dropping all formatting. */
export function miniMessageToPlainText(source: string): string {
  return renderMiniMessage(source).plainText;
}

export interface ClickEventInfo {
  label: string;
  hint: string;
}

export function describeClick(event: ClickSpec): ClickEventInfo {
  switch (event.action) {
    case 'open_url':
      return { label: '打开链接', hint: `在浏览器中打开：${event.value}` };
    case 'open_file':
      return { label: '打开文件', hint: `请求客户端打开文件：${event.value}` };
    case 'run_command':
      return { label: '执行命令', hint: `点击后由客户端执行：${event.value}` };
    case 'suggest_command':
      return { label: '填入命令', hint: `把命令填入聊天栏：${event.value}` };
    case 'change_page':
      return { label: '翻页', hint: `翻到第 ${event.value} 页` };
    case 'copy_to_clipboard':
      return { label: '复制到剪贴板', hint: `复制：${event.value}` };
    case 'custom':
      return { label: '自定义动作', hint: `自定义点击动作：${event.value}` };
  }
}

/** Map placeholder metadata to a display-friendly CSS accent. */
export function accentForSprite(meta: string): string {
  const lower = meta.toLowerCase();
  for (const [key, color] of Object.entries(ITEM_COLORS)) {
    if (key !== 'default' && lower.includes(key)) return color;
  }
  if (lower.includes('stone')) return '#9aa8b8';
  return '#b3bfd0';
}

/** Root-level convenience: used by tree views to read top-level nodes. */
export function rootChildren(root: RootNode): MMNode[] {
  return root.children;
}
