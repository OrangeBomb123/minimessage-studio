export interface MinecraftColor {
  name: string;
  label: string;
  hex: string;
}

/** The sixteen named colors supported by Minecraft and Adventure's MiniMessage. */
export const MINECRAFT_COLORS: MinecraftColor[] = [
  { name: 'black', label: '黑色', hex: '#000000' },
  { name: 'dark_blue', label: '深蓝', hex: '#0000AA' },
  { name: 'dark_green', label: '深绿', hex: '#00AA00' },
  { name: 'dark_aqua', label: '深青', hex: '#00AAAA' },
  { name: 'dark_red', label: '深红', hex: '#AA0000' },
  { name: 'dark_purple', label: '深紫', hex: '#AA00AA' },
  { name: 'gold', label: '金色', hex: '#FFAA00' },
  { name: 'gray', label: '灰色', hex: '#AAAAAA' },
  { name: 'dark_gray', label: '深灰', hex: '#555555' },
  { name: 'blue', label: '蓝色', hex: '#5555FF' },
  { name: 'green', label: '绿色', hex: '#55FF55' },
  { name: 'aqua', label: '青色', hex: '#55FFFF' },
  { name: 'red', label: '红色', hex: '#FF5555' },
  { name: 'light_purple', label: '粉紫', hex: '#FF55FF' },
  { name: 'yellow', label: '黄色', hex: '#FFFF55' },
  { name: 'white', label: '白色', hex: '#FFFFFF' },
];

export const COLOR_ALIASES: Record<string, string> = {
  grey: 'gray',
  dark_grey: 'dark_gray',
};

const colorByName = new Map(MINECRAFT_COLORS.map((color) => [color.name, color]));

/** Resolve a named color, accepting the grey/gray spelling aliases. */
export function namedColor(name: string): MinecraftColor | null {
  const key = name.toLowerCase();
  return colorByName.get(COLOR_ALIASES[key] ?? key) ?? null;
}

export type RGB = readonly [number, number, number];

export function isHexColor(value: string, allowAlpha = false): boolean {
  return allowAlpha ? /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value) : /^#[0-9a-fA-F]{6}$/.test(value);
}

export function hexToRgb(hex: string): RGB | null {
  if (!isHexColor(hex)) return null;
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function rgbToHex(rgb: RGB): string {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(rgb[0])}${channel(rgb[1])}${channel(rgb[2])}`.toUpperCase();
}

/**
 * Parse a MiniMessage color argument. Hex colors require the #RRGGBB form.
 * `allowAlpha` is used by <shadow>, whose hex form may carry an alpha byte.
 */
export function resolveColor(value: string, allowAlpha = false): { hex: string; rgb: RGB } | null {
  const trimmed = value.trim();
  if (trimmed.startsWith('#')) {
    if (!isHexColor(trimmed, allowAlpha)) return null;
    const rgb = hexToRgb(trimmed);
    if (!rgb) return null;
    return { hex: trimmed.slice(0, 7), rgb };
  }
  const named = namedColor(trimmed);
  return named ? { hex: named.hex, rgb: hexToRgb(named.hex)! } : null;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Sample a multi-stop linear gradient. `t` is clamped to [0, 1]. */
export function sampleGradient(colors: readonly RGB[], t: number): RGB {
  if (colors.length === 0) return [255, 255, 255];
  if (colors.length === 1) return colors[0];
  const clamped = clamp01(t);
  const scaled = clamped * (colors.length - 1);
  const index = Math.min(colors.length - 2, Math.floor(scaled));
  const local = scaled - index;
  const from = colors[index];
  const to = colors[index + 1];
  return [
    from[0] + (to[0] - from[0]) * local,
    from[1] + (to[1] - from[1]) * local,
    from[2] + (to[2] - from[2]) * local,
  ];
}

/** A pleasant, high-contrast hue wheel used to approximate MiniMessage's rainbow tag. */
export function rainbowColor(progress: number, phase = 0, reversed = false): string {
  const direction = reversed ? 1 - progress : progress;
  const hue = (((direction * 300 + phase * 180) % 360) + 360) % 360;
  const [r, g, b] = hslToRgb(hue, 0.92, 0.68);
  return rgbToHex([r, g, b]);
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Convert #RRGGBB plus 0..1 alpha to a CSS rgba() value. */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/** Resolve a #RRGGBBAA shadow argument to { hex, alpha }. */
export function resolveShadowColor(value: string): { hex: string; alpha: number | null } | null {
  if (value.startsWith('#')) {
    if (!isHexColor(value, true)) return null;
    const alpha = value.length === 9 ? Number.parseInt(value.slice(7, 9), 16) / 255 : null;
    return { hex: value.slice(0, 7), alpha };
  }
  const named = namedColor(value);
  return named ? { hex: named.hex, alpha: null } : null;
}

export interface PrideFlag {
  id: string;
  name: string;
  stripes: string[];
}

/**
 * Supported <pride> flags. Stripes are laid out as an even gradient, matching
 * how MiniMessage distributes flag colors through its gradient implementation.
 */
export const PRIDE_FLAGS: PrideFlag[] = [
  { id: 'pride', name: '彩虹骄傲', stripes: ['#E40303', '#FF8C00', '#FFED00', '#008026', '#24408E', '#732982'] },
  { id: 'progress', name: '进步骄傲', stripes: ['#FFFFFF', '#FFAFC8', '#74D7EE', '#613915', '#000000', '#E40303', '#FF8C00', '#FFED00', '#008026', '#24408E', '#732982'] },
  { id: 'trans', name: '跨性别', stripes: ['#5BCEFA', '#F5A9B8', '#FFFFFF', '#F5A9B8', '#5BCEFA'] },
  { id: 'bi', name: '双性恋', stripes: ['#D60270', '#D60270', '#9B4F96', '#0038A8', '#0038A8'] },
  { id: 'pan', name: '泛性恋', stripes: ['#FF218C', '#FFD800', '#21B1FF'] },
  { id: 'nb', name: '非二元', stripes: ['#FCF434', '#FFFFFF', '#9C59D1', '#2C2C2C'] },
  { id: 'lesbian', name: '女同性恋', stripes: ['#D52D00', '#EF7627', '#FF9A56', '#FFFFFF', '#D162A4', '#B55690', '#A30262'] },
  { id: 'ace', name: '无性恋', stripes: ['#000000', '#A4A4A4', '#FFFFFF', '#800080'] },
  { id: 'agender', name: '无性别', stripes: ['#000000', '#B9B9B9', '#FFFFFF', '#B8F483', '#FFFFFF', '#B9B9B9', '#000000'] },
  { id: 'demisexual', name: '半性恋', stripes: ['#000000', '#6E0071', '#D3D3D3', '#FFFFFF', '#6E0071', '#000000'] },
  { id: 'genderqueer', name: '性别酷儿', stripes: ['#B57EDC', '#FFFFFF', '#4A8123'] },
  { id: 'genderfluid', name: '性别流动', stripes: ['#FF75A2', '#FFFFFF', '#BE18D6', '#000000', '#333EBD'] },
  { id: 'intersex', name: '间性', stripes: ['#FFD800', '#7902AA', '#FFD800'] },
  { id: 'aro', name: '无浪漫倾向', stripes: ['#3DA542', '#A7D379', '#FFFFFF', '#A9A9A9', '#000000'] },
  { id: 'baker', name: 'Baker 骄傲', stripes: ['#FFFFFF', '#FFAFC8', '#74D7EE', '#613915', '#000000', '#E40303', '#FF8C00', '#FFED00', '#008026', '#24408E', '#732982'] },
  { id: 'philly', name: '费城骄傲', stripes: ['#D12229', '#F68A1E', '#FFD34E', '#4B8B3B', '#1E4A9E', '#7D2E8D', '#000000', '#8B5A2B'] },
  { id: 'queer', name: '酷儿', stripes: ['#000000', '#99D9EA', '#008026'] },
  { id: 'gay', name: '男同性恋', stripes: ['#008E97', '#4DAF4A', '#F5A623', '#E63946', '#7B2D8E'] },
  { id: 'bigender', name: '双性别', stripes: ['#C479A2', '#EDA5CD', '#D6C7E8', '#FFFFFF', '#D6C7E8', '#9C7CC6', '#6D6FB8'] },
  { id: 'demigender', name: '半性别', stripes: ['#7F7F7F', '#CECECE', '#FCF434', '#FFFFFF', '#FCF434', '#CECECE', '#7F7F7F'] },
  { id: 'femboy', name: 'Femboy', stripes: ['#F7A8B8', '#FFFFFF', '#55CDFC', '#FFFFFF', '#F7A8B8'] },
];

export const PRIDE_BY_ID = new Map(PRIDE_FLAGS.map((flag) => [flag.id, flag]));

/** Curated hex presets used by completion and helper snippets. */
export const HEX_PRESETS: { hex: string; label: string }[] = [
  { hex: '#7CF7C4', label: '薄荷' },
  { hex: '#62A8FF', label: '晴空' },
  { hex: '#B69CFF', label: '鸢尾' },
  { hex: '#FF8FC7', label: '樱花' },
  { hex: '#FFD76A', label: '蜂蜜' },
  { hex: '#FF8A5B', label: '落日' },
  { hex: '#5EEAD4', label: '青碧' },
  { hex: '#F0ABFC', label: '兰紫' },
  { hex: '#FCA5A5', label: '珊瑚' },
  { hex: '#93C5FD', label: '雾蓝' },
  { hex: '#FDE68A', label: '奶油' },
  { hex: '#86EFAC', label: '新芽' },
];
