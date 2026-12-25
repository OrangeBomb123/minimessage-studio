import {
  PRIDE_BY_ID,
  clamp01,
  hexToRgb,
  resolveColor,
  resolveShadowColor,
  type RGB,
} from './colors';
import {
  classifyTag,
  type Decoration,
  type TagClassification,
  type TagType,
} from './tag-meta';

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  hint?: string;
  from: number;
  to: number;
}

export interface TagArgToken {
  value: string;
  raw: string;
  start: number;
  end: number;
  quoted: boolean;
  quote?: "'" | '"';
}

export interface TagToken {
  kind: 'tag';
  start: number;
  end: number;
  raw: string;
  name: string;
  lowerName: string;
  nameStart: number;
  nameEnd: number;
  args: TagArgToken[];
  closing: boolean;
  selfClosing: boolean;
  valid: boolean;
  issue?: string;
}

export interface TextToken {
  kind: 'text';
  start: number;
  end: number;
  value: string;
  raw: string;
}

export interface EscapeToken {
  kind: 'escape';
  start: number;
  end: number;
  value: string;
  raw: string;
}

export interface MalformedToken {
  kind: 'malformed';
  start: number;
  end: number;
  raw: string;
  reason: 'missing_gt';
}

export type Token = TextToken | EscapeToken | MalformedToken | TagToken;

export interface TextNode {
  type: 'text';
  value: string;
  from: number;
  to: number;
  escaped: boolean;
}

export interface ClickSpec {
  action: ClickAction;
  value: string;
}

export type ClickAction =
  | 'open_url'
  | 'open_file'
  | 'run_command'
  | 'suggest_command'
  | 'change_page'
  | 'copy_to_clipboard'
  | 'custom';

export type HoverSpec =
  | { action: 'show_text'; text: string }
  | { action: 'show_item'; itemType: string; count: number; extras?: string }
  | { action: 'show_entity'; entityType: string; uuid: string; name?: string };

export type DynamicSpec =
  | { type: 'gradient'; colors: RGB[]; phase: number; colorArgs: string[] }
  | { type: 'rainbow'; reversed: boolean; phase: number }
  | { type: 'transition'; colors: RGB[]; phase: number; colorArgs: string[] }
  | { type: 'pride'; flag: string; colors: RGB[]; phase: number };

export type TagPayload =
  | { kind: 'color'; name: string; hex: string }
  | { kind: 'decoration'; decoration: Decoration; value: boolean }
  | { kind: 'shadow'; hex: string | null; alpha: number }
  | { kind: 'dynamic'; spec: DynamicSpec }
  | { kind: 'click'; event: ClickSpec | null }
  | { kind: 'hover'; event: HoverSpec | null }
  | { kind: 'insert'; text: string }
  | { kind: 'font'; font: string }
  | { kind: 'reset' }
  | { kind: 'newline' }
  | { kind: 'key'; key: string }
  | { kind: 'lang'; key: string; fallback?: string; args: string[]; fallbackKind: 'lang' | 'lang_or' }
  | { kind: 'selector'; selector: string; separator?: string }
  | { kind: 'score'; holder: string; objective: string }
  | { kind: 'nbt'; source: string; id: string; path: string; separator?: string; interpret: boolean; raw: string }
  | { kind: 'sprite'; atlas?: string; sprite: string; raw: string }
  | { kind: 'head'; target: string; outerLayer: boolean }
  | { kind: 'invalid' };

export interface ElementNode {
  type: 'element';
  tag: TagType;
  name: string;
  rawName: string;
  args: string[];
  payload: TagPayload;
  children: MMNode[];
  from: number;
  to: number;
  openFrom: number;
  openTo: number;
  closeFrom?: number;
  closeTo?: number;
  autoClosed: boolean;
  selfClosing: boolean;
}

export interface RootNode {
  type: 'root';
  children: MMNode[];
  from: number;
  to: number;
}

export type MMNode = TextNode | ElementNode;

export interface ParseStats {
  tagCount: number;
  colorTagCount: number;
  dynamicTagCount: number;
  interactiveTagCount: number;
}

export interface ParseResult {
  source: string;
  root: RootNode;
  tokens: Token[];
  diagnostics: Diagnostic[];
  stats: ParseStats;
}

const WS = /\s/;
const NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

function isWhitespace(char: string): boolean {
  return WS.test(char);
}

/**
 * Find the closing `>` of a tag while ignoring `>` inside quoted arguments.
 * Quotes only become meaningful after the first top-level colon (the argument
 * section), so an apostrophe in a malformed tag name cannot swallow the input.
 */
function findTagEnd(input: string, start: number): number {
  let quote: "'" | '"' | null = null;
  // Quotes only open at the very start of an argument. An apostrophe inside an
  // unquoted argument (It's fine) is ordinary text.
  let atArgStart = false;
  for (let i = start; i < input.length; i += 1) {
    const char = input[i];
    if (quote) {
      if (char === '\\' && i + 1 < input.length && (input[i + 1] === quote || input[i + 1] === '\\')) {
        i += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '>') return i;
    if (char === ':') {
      atArgStart = true;
      continue;
    }
    if (atArgStart && (char === '"' || char === "'")) {
      quote = char;
      atArgStart = false;
      continue;
    }
    if (atArgStart) atArgStart = false;
  }
  return -1;
}

function makeMalformedNameToken(
  input: string,
  start: number,
  close: number,
  name: string,
  nameStart: number,
  nameEnd: number,
  issue: string,
): TagToken {
  return {
    kind: 'tag',
    start,
    end: close + 1,
    raw: input.slice(start, close + 1),
    name,
    lowerName: name.toLowerCase(),
    nameStart,
    nameEnd,
    args: [],
    closing: input[start + 1] === '/',
    selfClosing: false,
    valid: false,
    issue,
  };
}

function parseTagToken(input: string, start: number, close: number): TagToken {
  let p = start + 1;
  while (p < close && isWhitespace(input[p])) p += 1;

  let closing = false;
  if (input[p] === '/') {
    closing = true;
    p += 1;
    while (p < close && isWhitespace(input[p])) p += 1;
  }

  const nameStart = p;
  while (p < close && input[p] !== ':' && input[p] !== '/' && !isWhitespace(input[p])) p += 1;
  const name = input.slice(nameStart, p);
  const nameEnd = p;

  if (!name) {
    return makeMalformedNameToken(input, start, close, name, nameStart, nameEnd, '标签缺少名称');
  }

  if (closing) {
    // Adventure accepts arguments on closing tags (the official colour docs
    // use </color:blue>). They carry no meaning and are intentionally ignored.
    return {
      kind: 'tag',
      start,
      end: close + 1,
      raw: input.slice(start, close + 1),
      name,
      lowerName: name.toLowerCase(),
      nameStart,
      nameEnd,
      args: [],
      closing: true,
      selfClosing: false,
      valid: true,
    };
  }

  let bodyEnd = close;
  while (bodyEnd > p && isWhitespace(input[bodyEnd - 1])) bodyEnd -= 1;
  let selfClosing = false;
  if (input[bodyEnd - 1] === '/') {
    selfClosing = true;
    bodyEnd -= 1;
    while (bodyEnd > p && isWhitespace(input[bodyEnd - 1])) bodyEnd -= 1;
  }

  const args: TagArgToken[] = [];
  let q = p;
  let valid = true;
  let issue: string | undefined;

  while (q < bodyEnd) {
    while (q < bodyEnd && isWhitespace(input[q])) q += 1;
    if (q >= bodyEnd) break;
    if (input[q] !== ':') {
      valid = false;
      issue = '参数之间需要用冒号分隔';
      break;
    }
    q += 1;
    if (q >= bodyEnd) {
      args.push({ value: '', raw: '', start: q, end: q, quoted: false });
      break;
    }

    const first = input[q];
    if (first === "'" || first === '"') {
      const quote = first;
      const argStart = q;
      q += 1;
      let value = '';
      let closed = false;
      while (q < bodyEnd) {
        const char = input[q];
        if (
          char === '\\' &&
          q + 1 < bodyEnd &&
          (input[q + 1] === quote || input[q + 1] === '\\')
        ) {
          value += input[q + 1];
          q += 2;
          continue;
        }
        if (char === quote) {
          closed = true;
          q += 1;
          break;
        }
        value += char;
        q += 1;
      }
      args.push({
        value,
        raw: input.slice(argStart, q),
        start: argStart,
        end: q,
        quoted: true,
        quote,
      });
      if (!closed) {
        valid = false;
        issue = '引号没有闭合';
        break;
      }
      while (q < bodyEnd && isWhitespace(input[q])) q += 1;
      if (q < bodyEnd && input[q] !== ':') {
        valid = false;
        issue = '引号结束后需要用冒号分隔下一个参数';
        break;
      }
    } else {
      const argStart = q;
      while (q < bodyEnd && input[q] !== ':') q += 1;
      let argEnd = q;
      while (argEnd > argStart && isWhitespace(input[argEnd - 1])) argEnd -= 1;
      args.push({
        value: input.slice(argStart, argEnd),
        raw: input.slice(argStart, argEnd),
        start: argStart,
        end: argEnd,
        quoted: false,
      });
      q = argEnd;
    }
  }

  return {
    kind: 'tag',
    start,
    end: close + 1,
    raw: input.slice(start, close + 1),
    name,
    lowerName: name.toLowerCase(),
    nameStart,
    nameEnd,
    args,
    closing,
    selfClosing,
    valid,
    issue,
  };
}

/** Tokenize MiniMessage source. The lexer never throws on arbitrary user input. */
export function lexMiniMessage(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      tokens.push({
        kind: 'text',
        start: textStart,
        end,
        value: input.slice(textStart, end),
        raw: input.slice(textStart, end),
      });
    }
  };

  while (i < input.length) {
    const char = input[i];
    if (char === '\\' && (input[i + 1] === '<' || input[i + 1] === '\\')) {
      flushText(i);
      tokens.push({
        kind: 'escape',
        start: i,
        end: i + 2,
        value: input[i + 1],
        raw: input.slice(i, i + 2),
      });
      i += 2;
      textStart = i;
      continue;
    }
    if (char === '<') {
      flushText(i);
      const close = findTagEnd(input, i + 1);
      if (close === -1) {
        tokens.push({
          kind: 'malformed',
          start: i,
          end: input.length,
          raw: input.slice(i),
          reason: 'missing_gt',
        });
        i = input.length;
        textStart = i;
        break;
      }
      tokens.push(parseTagToken(input, i, close));
      i = close + 1;
      textStart = i;
      continue;
    }
    i += 1;
  }
  flushText(input.length);
  return tokens;
}

class DiagnosticSink {
  private diagnostics: Omit<Diagnostic, 'id'>[] = [];

  add(
    severity: DiagnosticSeverity,
    code: string,
    message: string,
    from: number,
    to: number,
    hint?: string,
  ): void {
    this.diagnostics.push({ severity, code, message, hint, from, to });
  }

  finish(): Diagnostic[] {
    const order: Record<DiagnosticSeverity, number> = { error: 0, warning: 1, info: 2 };
    return this.diagnostics
      .map((item, index) => ({ item, index }))
      .sort((a, b) => a.item.from - b.item.from || order[a.item.severity] - order[b.item.severity] || a.index - b.index)
      .map(({ item }, index) => ({ ...item, id: `diag-${index}` }));
  }
}

function argSpan(token: TagToken, index: number): [number, number] {
  const arg = token.args[index];
  return arg ? [arg.start, arg.end] : [token.start, token.end];
}

function tagSpan(token: TagToken): [number, number] {
  return [token.start, token.end];
}

function parsePhase(
  raw: string,
  token: TagToken,
  sink: DiagnosticSink,
  code: string,
): number | null {
  if (!NUMBER_RE.test(raw.trim())) {
    sink.add(
      'error',
      code,
      `“${raw}” 不是有效的 phase 数值。`,
      ...tagSpan(token),
      'phase 是可选的小数，例如 <gradient:red:blue:0.5>；取值范围为 -1 到 1。',
    );
    return null;
  }
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  if (value < -1 || value > 1) {
    sink.add(
      'info',
      'phase_clamped',
      `phase ${raw} 超出建议范围，预览已按 ${Math.max(-1, Math.min(1, value))} 处理。`,
      ...tagSpan(token),
      'Adventure 文档建议将 phase 保持在 -1 到 1 之间。',
    );
    return Math.max(-1, Math.min(1, value));
  }
  return value;
}

interface ParsedColors {
  colors: RGB[];
  colorArgs: string[];
  phase: number;
}

function parseColorList(
  rawArgs: string[],
  token: TagToken,
  sink: DiagnosticSink,
  options: { allowEmpty?: boolean; allowPhaseOnly?: boolean } = {},
): ParsedColors {
  const values = [...rawArgs];
  let phase = 0;
  if (values.length > 0 && NUMBER_RE.test(values[values.length - 1].trim())) {
    const rawPhase = values.pop()!;
    phase = parsePhase(rawPhase, token, sink, 'invalid_phase') ?? 0;
  }

  if (values.length === 0) {
    if (!options.allowEmpty || (rawArgs.length > 0 && !options.allowPhaseOnly)) {
      sink.add(
        'error',
        'missing_gradient_colors',
        '需要至少一种颜色，例如 <gradient:red:blue> 或 <transition:#7CF7C4:#B69CFF>。',
        ...tagSpan(token),
      );
    }
    return { colors: [], colorArgs: [], phase };
  }

  const colors: RGB[] = [];
  const colorArgs: string[] = [];
  for (const value of values) {
    const resolved = resolveColor(value);
    if (!resolved) {
      sink.add(
        'error',
        'invalid_color',
        `无法识别颜色 “${value || '（空）'}”。`,
        ...tagSpan(token),
        '请使用 Minecraft 颜色名（red、gold…）或 #RRGGBB 十六进制颜色。',
      );
      continue;
    }
    colors.push(resolved.rgb);
    colorArgs.push(value.trim());
  }
  return { colors, colorArgs, phase };
}

const CLICK_ACTIONS: ClickAction[] = [
  'open_url',
  'open_file',
  'run_command',
  'suggest_command',
  'change_page',
  'copy_to_clipboard',
  'custom',
];

const HOVER_ACTIONS = ['show_text', 'show_item', 'show_entity'] as const;

function parsePayload(
  cls: TagClassification,
  token: TagToken,
  sink: DiagnosticSink,
): TagPayload {
  const args = token.args.map((arg) => arg.value);
  const noArgs = (label = `<${token.name}>`) => {
    if (args.length > 0) {
      sink.add(
        'error',
        'unexpected_args',
        `${label} 不接受参数。`,
        ...tagSpan(token),
        '如果参数中含有冒号，请用单引号或双引号包住参数。',
      );
    }
  };

  switch (cls.type) {
    case 'color': {
      noArgs();
      const hex = cls.hex ?? cls.color?.hex ?? '#FFFFFF';
      return { kind: 'color', name: cls.color?.name ?? hex, hex };
    }

    case 'colorVerbose': {
      if (args.length === 0) {
        sink.add(
          'error',
          'missing_color',
          'color 需要一个颜色参数。',
          ...tagSpan(token),
          '例如 <color:gold>文字</color> 或 <color:#7CF7C4>文字</color>。',
        );
        return { kind: 'invalid' };
      }
      const resolved = resolveColor(args[0]);
      if (!resolved) {
        sink.add(
          'error',
          'invalid_color',
          `无法识别颜色 “${args[0] || '（空）'}”。`,
          ...argSpan(token, 0),
          '请使用 Minecraft 颜色名（red、gold…）或 #RRGGBB。',
        );
      }
      if (args.length > 1) {
        sink.add(
          'error',
          'unexpected_args',
          'color 只需要一个颜色参数。',
          ...argSpan(token, 1),
        );
      }
      return resolved ? { kind: 'color', name: args[0].toLowerCase(), hex: resolved.hex } : { kind: 'invalid' };
    }

    case 'decoration': {
      const decoration = cls.decoration!;
      let value = !cls.negated;
      if (cls.negated && args.length > 0) {
        sink.add(
          'error',
          'unexpected_args',
          `取反写法 <!${decoration}> 不接受参数。`,
          ...argSpan(token, 0),
        );
      } else if (args.length > 0) {
        const raw = args[0].toLowerCase();
        if (raw === 'false') value = false;
        else if (raw === 'true') value = true;
        else {
          sink.add(
            'error',
            'invalid_boolean',
            `“${args[0] || '（空）'}” 不是有效的布尔值，样式按 true 处理。`,
            ...argSpan(token, 0),
            '使用 <bold:false> 或 <!bold> 关闭样式。',
          );
          value = true;
        }
        if (args.length > 1) {
          sink.add('error', 'unexpected_args', '样式标签最多接受一个布尔参数。', ...argSpan(token, 1));
        }
      }
      return { kind: 'decoration', decoration, value };
    }

    case 'shadow': {
      if (cls.negated) {
        noArgs(`<!${token.name.replace(/^!/, '')}>`);
        return { kind: 'shadow', hex: null, alpha: 0 };
      }
      if (args.length === 0) {
        sink.add(
          'error',
          'missing_shadow_color',
          'shadow 需要一个颜色参数。',
          ...tagSpan(token),
          '例如 <shadow:#FFD76A:0.5>文字</shadow>；使用 <!shadow> 可关闭阴影。',
        );
        return { kind: 'invalid' };
      }
      const resolved = resolveShadowColor(args[0]);
      if (!resolved) {
        sink.add(
          'error',
          'invalid_shadow_color',
          `无法识别阴影颜色 “${args[0] || '（空）'}”。`,
          ...argSpan(token, 0),
          '需要 Minecraft 颜色名、#RRGGBB 或带透明度的 #RRGGBBAA。',
        );
      }
      let alpha = resolved?.alpha ?? 0.25;
      if (args.length > 1 && args[1] !== '') {
        const parsed = Number(args[1]);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          sink.add(
            'error',
            'invalid_shadow_alpha',
            '阴影透明度必须是 0 到 1 之间的数字。',
            ...argSpan(token, 1),
            '省略透明度时默认为 0.25。',
          );
        } else if (resolved?.alpha == null) {
          alpha = parsed;
        }
      }
      if (args.length > 2) {
        sink.add('error', 'unexpected_args', 'shadow 最多接受颜色和透明度两个参数。', ...argSpan(token, 2));
      }
      if (!resolved) return { kind: 'invalid' };
      return { kind: 'shadow', hex: resolved.hex, alpha: clamp01(alpha) };
    }

    case 'reset': {
      noArgs();
      return { kind: 'reset' };
    }

    case 'newline': {
      noArgs();
      return { kind: 'newline' };
    }

    case 'gradient': {
      const parsed = parseColorList(args, token, sink, {
        allowEmpty: true,
        allowPhaseOnly: false,
      });
      if (parsed.colors.length === 0) {
        // The official docs showcase <gradient> without colors. Treat that as a
        // default rainbow. When colors were supplied but none were valid, keep
        // the content unstyled and let the error diagnostics explain why.
        if (args.length === 0) {
          return { kind: 'dynamic', spec: { type: 'rainbow', reversed: false, phase: 0 } };
        }
        return { kind: 'invalid' };
      }
      return {
        kind: 'dynamic',
        spec: { type: 'gradient', colors: parsed.colors, phase: parsed.phase, colorArgs: parsed.colorArgs },
      };
    }

    case 'rainbow': {
      if (args.length > 1) {
        sink.add(
          'error',
          'unexpected_args',
          'rainbow 只接受一个可选参数，例如 <rainbow:!0.5>。',
          ...argSpan(token, 1),
        );
      }
      const raw = (args[0] ?? '').trim();
      let reversed = false;
      let phase = 0;
      if (raw) {
        if (raw.startsWith('!')) {
          reversed = true;
          const rest = raw.slice(1);
          if (rest !== '') {
            if (!NUMBER_RE.test(rest)) {
              sink.add(
                'error',
                'invalid_phase',
                `“${raw}” 不是有效的 rainbow 参数。`,
                ...argSpan(token, 0),
                'rainbow 参数可选 !（反转）和数字 phase，例如 <rainbow:!0.5>。',
              );
            } else {
              phase = Number.parseFloat(rest) || 0;
            }
          }
        } else if (NUMBER_RE.test(raw)) {
          phase = Number.parseFloat(raw) || 0;
        } else {
          sink.add(
            'error',
            'invalid_phase',
            `“${raw}” 不是有效的 rainbow 参数。`,
            ...argSpan(token, 0),
            'rainbow 参数可选 !（反转）和数字 phase，例如 <rainbow:!0.5>。',
          );
        }
      }
      return { kind: 'dynamic', spec: { type: 'rainbow', reversed, phase } };
    }

    case 'transition': {
      const parsed = parseColorList(args, token, sink, { allowEmpty: false });
      if (parsed.colors.length === 0) return { kind: 'invalid' };
      return {
        kind: 'dynamic',
        spec: { type: 'transition', colors: parsed.colors, phase: parsed.phase, colorArgs: parsed.colorArgs },
      };
    }

    case 'pride': {
      let flagId = 'pride';
      let phase = 0;
      if (args.length > 0 && args[0] !== '') {
        if (NUMBER_RE.test(args[0].trim())) {
          phase = parsePhase(args[0], token, sink, 'invalid_phase') ?? 0;
        } else {
          const key = args[0].toLowerCase();
          if (PRIDE_BY_ID.has(key)) flagId = key;
          else {
            sink.add(
              'warning',
              'unknown_pride_flag',
              `未知的骄傲旗帜 “${args[0]}”，预览已回退为彩虹旗。`,
              ...argSpan(token, 0),
              '可用的旗帜包括 pride、trans、bi、pan、nb、lesbian、ace、agender、gay 等。',
            );
          }
          if (args.length > 1 && args[1] !== '') {
            phase = parsePhase(args[1], token, sink, 'invalid_phase') ?? 0;
          }
        }
      }
      if (args.length > 2) {
        sink.add('error', 'unexpected_args', 'pride 最多接受旗帜名称和 phase 两个参数。', ...argSpan(token, 2));
      }
      const flag = PRIDE_BY_ID.get(flagId) ?? PRIDE_BY_ID.get('pride')!;
      const colors = flag.stripes.map((hex) => hexToRgb(hex)).filter((rgb): rgb is RGB => rgb !== null);
      return { kind: 'dynamic', spec: { type: 'pride', flag: flag.id, colors, phase } };
    }

    case 'click': {
      if (args.length < 2) {
        sink.add(
          'error',
          'missing_click_argument',
          'click 需要动作和参数两部分。',
          ...tagSpan(token),
          "例如 <click:open_url:'https://example.com'>点击这里</click>。",
        );
        return { kind: 'click', event: null };
      }
      const action = args[0].trim().toLowerCase();
      const value = args.slice(1).join(':').trim();
      if (!CLICK_ACTIONS.includes(action as ClickAction)) {
        sink.add(
          'error',
          'unknown_click_action',
          `未知的点击动作 “${args[0] || '（空）'}”。`,
          ...argSpan(token, 0),
          '可用动作：open_url、run_command、suggest_command、copy_to_clipboard、change_page、open_file、custom。',
        );
        return { kind: 'click', event: null };
      }
      if (!value) {
        sink.add(
          'error',
          'missing_click_value',
          `click:${action} 缺少动作参数。`,
          ...tagSpan(token),
          '请用单引号包住包含空格或冒号的参数。',
        );
        return { kind: 'click', event: null };
      }
      if (action === 'change_page' && !/^[1-9]\d*$/.test(value)) {
        sink.add(
          'warning',
          'invalid_page',
          'change_page 的参数通常是大于 0 的整数页码。',
          ...argSpan(token, 1),
        );
      }
      return { kind: 'click', event: { action: action as ClickAction, value } };
    }

    case 'hover': {
      const action = (args[0] ?? '').trim().toLowerCase();
      if (!action) {
        sink.add(
          'error',
          'missing_hover_action',
          'hover 需要动作和参数，例如 <hover:show_text:\'<yellow>提示</yellow>\'>悬停文字</hover>。',
          ...tagSpan(token),
          '可用动作：show_text、show_item、show_entity。',
        );
        return { kind: 'hover', event: null };
      }
      if (!HOVER_ACTIONS.includes(action as (typeof HOVER_ACTIONS)[number])) {
        sink.add(
          'error',
          'unknown_hover_action',
          `未知的悬停动作 “${args[0]}”。`,
          ...argSpan(token, 0),
          '可用动作：show_text、show_item、show_entity。',
        );
        return { kind: 'hover', event: null };
      }
      if (action === 'show_text') {
        const text = args.slice(1).join(':');
        if (!text) {
          sink.add(
            'error',
            'missing_hover_text',
            'hover:show_text 缺少要显示的提示内容。',
            ...tagSpan(token),
            "例如 <hover:show_text:'<yellow>你好</yellow>'>悬停文字</hover>。",
          );
          return { kind: 'hover', event: null };
        }
        return { kind: 'hover', event: { action: 'show_text', text } };
      }
      if (action === 'show_item') {
        const itemType = (args[1] ?? '').trim();
        if (!itemType) {
          sink.add(
            'error',
            'missing_hover_item',
            'hover:show_item 需要物品 ID。',
            ...tagSpan(token),
            "例如 <hover:show_item:diamond_sword:1:'{...}'>钻石剑</hover>。",
          );
          return { kind: 'hover', event: null };
        }
        let count = 1;
        let extras: string | undefined;
        if (args.length > 2) {
          if (/^\d+$/.test(args[2]) && Number(args[2]) > 0) {
            count = Math.min(999, Number(args[2]));
            extras = args.length > 3 ? args.slice(3).join(':') : undefined;
          } else {
            extras = args.slice(2).join(':');
          }
        }
        return { kind: 'hover', event: { action: 'show_item', itemType, count, extras } };
      }
      const entityType = (args[1] ?? '').trim();
      const uuid = (args[2] ?? '').trim();
      if (!entityType || !uuid) {
        sink.add(
          'error',
          'missing_hover_entity',
          'hover:show_entity 需要实体类型和 UUID。',
          ...tagSpan(token),
          '格式：<hover:show_entity:entity_type:uuid[:name]>文字</hover>。',
        );
        return { kind: 'hover', event: null };
      }
      return {
        kind: 'hover',
        event: {
          action: 'show_entity',
          entityType,
          uuid,
          name: args.length > 3 ? args.slice(3).join(':') : undefined,
        },
      };
    }

    case 'insert': {
      const text = args.join(':');
      if (!text) {
        sink.add(
          'error',
          'missing_insert_text',
          'insert 需要指定要插入的文本。',
          ...tagSpan(token),
          "例如 <insert:'/spawn'>Shift + 点击这里</insert>。",
        );
        return { kind: 'invalid' };
      }
      return { kind: 'insert', text };
    }

    case 'font': {
      const font = args.join(':').trim();
      if (!font) {
        sink.add(
          'error',
          'missing_font',
          'font 需要字体 ID。',
          ...tagSpan(token),
          '例如 <font:uniform>等宽文字</font> 或 <font:minecraft:alt>像素字体</font>。',
        );
        return { kind: 'invalid' };
      }
      return { kind: 'font', font };
    }

    case 'key': {
      const key = args.join(':').trim();
      if (!key) {
        sink.add(
          'error',
          'missing_key',
          'key 需要按键 ID，例如 <key:key.jump>。',
          ...tagSpan(token),
          '常见值：key.jump、key.forward、key.inventory、key.drop。',
        );
        return { kind: 'key', key: '' };
      }
      return { kind: 'key', key };
    }

    case 'lang':
    case 'langOr': {
      const key = (args[0] ?? '').trim();
      if (!key) {
        sink.add(
          'error',
          'missing_lang_key',
          cls.type === 'lang' ? 'lang 需要翻译键。' : 'lang_or 需要翻译键和回退文本。',
          ...tagSpan(token),
          "例如 <lang:block.minecraft.diamond_block> 或 <lang_or:some.key:'回退文本'>。",
        );
        return { kind: 'lang', key: '', args: [], fallbackKind: cls.type === 'lang' ? 'lang' : 'lang_or' };
      }
      if (cls.type === 'langOr') {
        const fallback = args.length > 1 ? args[1] : undefined;
        if (fallback === undefined) {
          sink.add(
            'error',
            'missing_lang_fallback',
            'lang_or 需要提供回退文本。',
            ...tagSpan(token),
            "例如 <lang_or:some.key:'回退文本'>，当客户端找不到翻译键时显示回退文本。",
          );
        }
        return {
          kind: 'lang',
          key,
          fallback,
          args: args.slice(2),
          fallbackKind: 'lang_or',
        };
      }
      return { kind: 'lang', key, args: args.slice(1), fallbackKind: 'lang' };
    }

    case 'selector': {
      const selector = (args[0] ?? '').trim();
      if (!selector) {
        sink.add(
          'error',
          'missing_selector',
          'selector 需要一个选择器。',
          ...tagSpan(token),
          '例如 <selector:@e[limit=5]> 或 <selector:@s>。',
        );
        return { kind: 'selector', selector: '' };
      }
      return {
        kind: 'selector',
        selector,
        separator: args.length > 1 ? args[1] : undefined,
      };
    }

    case 'score': {
      const holder = (args[0] ?? '').trim();
      const objective = (args[1] ?? '').trim();
      if (!holder || !objective) {
        sink.add(
          'error',
          'missing_score_argument',
          'score 需要计分板持有者和目标名称。',
          ...tagSpan(token),
          '例如 <score:Steve:points>。',
        );
        return { kind: 'invalid' };
      }
      return { kind: 'score', holder, objective };
    }

    case 'nbt': {
      const source = (args[0] ?? '').toLowerCase();
      const id = (args[1] ?? '').trim();
      const path = args[2] ?? '';
      if (!source || !id || !path) {
        sink.add(
          'error',
          'missing_nbt_argument',
          'nbt 需要数据源、ID 和 NBT 路径。',
          ...tagSpan(token),
          "例如 <nbt:entity:'@s':Health> 或 <nbt:storage:namespace:path:some.path>。",
        );
        return { kind: 'invalid' };
      }
      if (!['block', 'entity', 'storage'].includes(source)) {
        sink.add(
          'warning',
          'unknown_nbt_source',
          `nbt 数据源 “${source}” 不常见，通常为 block、entity 或 storage。`,
          ...argSpan(token, 0),
        );
      }
      const rest = args.slice(3);
      const interpret = rest.length > 0 && rest[rest.length - 1].toLowerCase() === 'interpret';
      const separatorParts = interpret ? rest.slice(0, -1) : rest;
      return {
        kind: 'nbt',
        source,
        id,
        path,
        separator: separatorParts.length > 0 ? separatorParts.join(':') : undefined,
        interpret,
        raw: args.join(':'),
      };
    }

    case 'sprite': {
      if (args.length === 0 || !args.some((value) => value !== '')) {
        sink.add(
          'error',
          'missing_sprite',
          'sprite 需要精灵图名称。',
          ...tagSpan(token),
          '例如 <sprite:blocks:block/stone> 或 <sprite:items:item/diamond>。',
        );
        return { kind: 'sprite', sprite: '', raw: '' };
      }
      if (args.length === 1) {
        return { kind: 'sprite', sprite: args[0], raw: args.join(':') };
      }
      return {
        kind: 'sprite',
        atlas: args[0],
        sprite: args.slice(1).join(':'),
        raw: args.join(':'),
      };
    }

    case 'head': {
      const target = (args[0] ?? '').trim();
      if (!target) {
        sink.add(
          'error',
          'missing_head_target',
          'head 需要玩家名、UUID 或皮肤路径。',
          ...tagSpan(token),
          '例如 <head:Steve>、<head:entity/player/wide/steve> 或 <head:Notch:false>。',
        );
        return { kind: 'head', target: '', outerLayer: true };
      }
      let outerLayer = true;
      if (args.length > 1) {
        const raw = args[1].toLowerCase();
        if (raw === 'false') outerLayer = false;
        else if (raw === 'true') outerLayer = true;
        else {
          sink.add(
            'warning',
            'invalid_boolean',
            'head 的外层参数只能是 true 或 false，预览按 true 处理。',
            ...argSpan(token, 1),
          );
        }
      }
      return { kind: 'head', target, outerLayer };
    }

    default:
      return { kind: 'invalid' };
  }
}

interface Frame {
  node: ElementNode;
  closeKey: string;
}

/**
 * Parse MiniMessage using Adventure's default lenient behavior:
 * unknown or invalid tags are ignored, and unclosed tags are auto-closed at EOF.
 */
export function parseMiniMessage(source: string): ParseResult {
  const tokens = lexMiniMessage(source);
  const sink = new DiagnosticSink();
  const root: RootNode = { type: 'root', children: [], from: 0, to: source.length };
  const stack: Frame[] = [];
  let tagCount = 0;
  let colorTagCount = 0;
  let dynamicTagCount = 0;
  let interactiveTagCount = 0;

  const currentChildren = (): MMNode[] => (stack.length > 0 ? stack[stack.length - 1].node.children : root.children);

  const appendText = (value: string, from: number, to: number, escaped: boolean) => {
    if (!value) return;
    const children = currentChildren();
    const last = children[children.length - 1];
    if (last && last.type === 'text' && last.to === from) {
      last.value += value;
      last.to = to;
      last.escaped = last.escaped || escaped;
      return;
    }
    children.push({ type: 'text', value, from, to, escaped });
  };

  const appendNode = (node: MMNode) => {
    const children = currentChildren();
    const last = children[children.length - 1];
    if (node.type === 'text' && last && last.type === 'text' && last.to === node.from) {
      last.value += node.value;
      last.to = node.to;
      last.escaped = last.escaped || node.escaped;
      return;
    }
    children.push(node);
  };

  for (const token of tokens) {
    if (token.kind === 'text') {
      appendText(token.value, token.start, token.end, false);
      continue;
    }
    if (token.kind === 'escape') {
      appendText(token.value, token.start, token.end, true);
      continue;
    }
    if (token.kind === 'malformed') {
      sink.add(
        'error',
        'unterminated_tag',
        '标签缺少结束的 >，预览中按普通文本显示。',
        token.start,
        token.end,
        '输入 < 后请补全标签，例如 <red>文字</red>。要显示字面量 <，请写成 \\<。',
      );
      appendText(token.raw, token.start, token.end, false);
      continue;
    }

    const cls = classifyTag(token.name);

    if (token.closing) {
      if (!cls.closeKey || cls.negated) {
        sink.add(
          'warning',
          'unknown_closing_tag',
          `未识别的闭合标签 </${token.name}>，已忽略。`,
          ...tagSpan(token),
          '标签名不区分大小写。可以打开“语法速查”查看所有标准标签。',
        );
        continue;
      }
      if (!token.valid) {
        sink.add('error', 'invalid_closing_tag', token.issue ?? '闭合标签格式不正确。', ...tagSpan(token));
      }
      let matchIndex = -1;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].closeKey === cls.closeKey) {
          matchIndex = i;
          break;
        }
      }
      if (matchIndex === -1) {
        sink.add(
          'warning',
          'unmatched_closing_tag',
          `找不到与 </${token.name}> 匹配的开始标签，已忽略。`,
          ...tagSpan(token),
          '闭合标签必须位于对应的开始标签之后；<reset> 也会结束之前所有未闭合的样式。',
        );
        continue;
      }
      const framesAbove = stack.slice(matchIndex + 1);
      for (const frame of framesAbove) {
        frame.node.autoClosed = true;
        frame.node.to = token.start;
      }
      const target = stack[matchIndex];
      target.node.closeFrom = token.start;
      target.node.closeTo = token.end;
      target.node.to = token.end;
      target.node.autoClosed = false;
      stack.length = matchIndex;
      continue;
    }

    if (cls.type === 'unknown') {
      if (token.name.startsWith('#') && !cls.hex) {
        sink.add(
          'error',
          'invalid_hex_color',
          '无法识别颜色：十六进制颜色需要完整的 #RRGGBB 六位写法。',
          ...tagSpan(token),
          '例如 <#7CF7C4>薄荷色文字</#7CF7C4>。',
        );
      } else {
        sink.add(
          'warning',
          'unknown_tag',
          `未识别的标签 <${token.name}>，MiniMessage 会忽略它，其中的内容仍会正常显示。`,
          ...tagSpan(token),
          '请检查拼写。标签名不区分大小写。',
        );
      }
      continue;
    }

    if (!token.valid) {
      sink.add('error', 'invalid_tag', token.issue ?? '标签格式不正确。', ...tagSpan(token));
      // Continue with the arguments that were successfully recognised so the
      // preview stays useful while the user fixes the syntax.
    }

    const payload = parsePayload(cls, token, sink);

    // <reset> closes every currently open tag. End those frames before placing
    // the reset node so the content that follows becomes a sibling at the root
    // and is not re-styled while we unwind the element tree.
    if (cls.type === 'reset' && stack.length > 0) {
      for (const frame of stack) {
        frame.node.autoClosed = true;
        frame.node.to = token.start;
      }
      stack.length = 0;
    }

    const node: ElementNode = {
      type: 'element',
      tag: cls.type,
      name: cls.type === 'color' ? cls.color?.name ?? cls.hex ?? token.lowerName : token.lowerName,
      rawName: token.name,
      args: token.args.map((arg) => arg.value),
      payload,
      children: [],
      from: token.start,
      to: token.end,
      openFrom: token.start,
      openTo: token.end,
      autoClosed: false,
      selfClosing: token.selfClosing,
    };
    appendNode(node);
    tagCount += 1;
    if (cls.category === 'color') colorTagCount += 1;
    if (cls.category === 'effect' && ['gradient', 'rainbow', 'transition', 'pride'].includes(cls.type)) {
      dynamicTagCount += 1;
    }
    if (cls.category === 'event') interactiveTagCount += 1;

    if (cls.closable && !token.selfClosing) {
      stack.push({ node, closeKey: cls.closeKey! });
    }
  }

  if (stack.length > 0) {
    const names = stack.map((frame) => `<${frame.node.rawName}>`).join('、');
    const spanFrom = stack[0].node.openFrom;
    const spanTo = stack[stack.length - 1].node.openTo;
    for (const frame of stack) {
      frame.node.autoClosed = true;
      frame.node.to = source.length;
    }
    sink.add(
      'info',
      'auto_closed_tags',
      `${stack.length} 个未闭合标签已自动闭合：${names}。`,
      spanFrom,
      spanTo,
      '这是 Adventure 默认的宽松模式行为。若目标环境启用了严格模式，请手动补齐闭合标签。',
    );
    stack.length = 0;
  }

  return {
    source,
    root,
    tokens,
    diagnostics: sink.finish(),
    stats: { tagCount, colorTagCount, dynamicTagCount, interactiveTagCount },
  };
}

/** Convert a character offset into a 1-based line and column. */
export function offsetToLineColumn(source: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(source.length, offset));
  let line = 1;
  let lastBreak = -1;
  for (let i = 0; i < clamped; i += 1) {
    if (source[i] === '\n') {
      line += 1;
      lastBreak = i;
    }
  }
  return { line, column: clamped - lastBreak };
}

/** Visit every node in document order. Return `false` from the visitor to skip children. */
export function visitNodes(
  node: RootNode | MMNode,
  visitor: (node: MMNode, depth: number, parent: RootNode | ElementNode) => boolean | void,
  depth = 0,
  parent?: RootNode | ElementNode,
): void {
  if (node.type === 'text') {
    if (parent) visitor(node, depth, parent);
    return;
  }
  if (node.type === 'element') {
    if (parent && visitor(node, depth, parent) === false) return;
    for (const child of node.children) {
      visitNodes(child, visitor, depth + 1, node);
    }
    return;
  }
  for (const child of node.children) {
    visitNodes(child, visitor, depth + 1, node);
  }
}

/** Collapse adjacent text nodes and drop empty ones — useful for hover tooltips. */
export function normalizeNodes(nodes: MMNode[]): MMNode[] {
  const result: MMNode[] = [];
  for (const node of nodes) {
    const last = result[result.length - 1];
    if (node.type === 'text' && last && last.type === 'text') {
      last.value += node.value;
      last.to = node.to;
      last.escaped = last.escaped || node.escaped;
    } else {
      result.push(node);
    }
  }
  return result;
}
