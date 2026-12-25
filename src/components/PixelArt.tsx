import type { CSSProperties } from 'react';

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const HAIR_PALETTES = [
  { base: '#4a2f24', dark: '#2c1b17', light: '#6a4636' },
  { base: '#c08a3e', dark: '#865a2b', light: '#e4b862' },
  { base: '#3e4669', dark: '#262b48', light: '#6170a1' },
  { base: '#7f3656', dark: '#511e39', light: '#b45a80' },
  { base: '#2a7b75', dark: '#18524f', light: '#4cb7aa' },
  { base: '#7a4bc2', dark: '#4c2a84', light: '#a47be8' },
];

/** A tiny deterministic pixel face used by <head> placeholders. */
export function PixelHead({ target, size = 19 }: { target: string; size?: number }) {
  const hash = hashString(target || 'Steve');
  const hair = HAIR_PALETTES[hash % HAIR_PALETTES.length];
  const skinTone = hash % 3 === 0 ? '#f0c6a2' : hash % 3 === 1 ? '#d6a078' : '#b97d57';
  const skinShadow = hash % 3 === 0 ? '#d6a47f' : hash % 3 === 1 ? '#b6815d' : '#996344';
  const eye = (hash & 4) === 0 ? '#322242' : '#224c4d';
  const shirt = ['#3f9c8b', '#5671d9', '#c65f6d', '#9a6ad6', '#d49643'][hash % 5];
  const style: CSSProperties = { width: size, height: size };

  return (
    <svg
      className="pixel-head"
      viewBox="0 0 8 8"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      style={style}
      aria-hidden="true"
    >
      <rect x="1" y="0" width="6" height="1" fill={hair.base} />
      <rect x="0" y="1" width="8" height="1" fill={hair.base} />
      <rect x="0" y="2" width="2" height="4" fill={hair.dark} />
      <rect x="6" y="2" width="2" height="4" fill={hair.dark} />
      <rect x="2" y="2" width="4" height="1" fill={hair.light} />
      <rect x="2" y="3" width="4" height="3" fill={skinTone} />
      <rect x="2" y="6" width="4" height="1" fill={skinShadow} />
      <rect x="3" y="4" width="1" height="1" fill={eye} />
      <rect x="4" y="4" width="1" height="1" fill={eye} />
      <rect x="3" y="5" width="2" height="1" fill={skinShadow} />
      <rect x="2" y="7" width="4" height="1" fill={shirt} />
    </svg>
  );
}

export type PixelKind = 'diamond' | 'grass_block' | 'apple' | 'diamond_sword' | 'torch';

interface PixelPattern {
  rows: string[];
  colors: Record<string, string>;
}

const PIXELS: Record<PixelKind, PixelPattern> = {
  diamond: {
    rows: [
      '..OOOO..',
      '.OLLWWO.',
      'OLLWWWWO',
      'OLWWWWWO',
      'OLWWWWWO',
      '.OLWWWO.',
      '..OWWO..',
      '...OO...',
    ],
    colors: { O: '#197f8f', L: '#54d9e3', W: '#d4ffff' },
  },
  grass_block: {
    rows: [
      'GGGGGGGG',
      'GgGGgGGG',
      'DGGGGgGG',
      'DDDDDDDD',
      'DdDDDDdD',
      'DDDdDDDD',
      'DdDDDDdD',
      'DDDDDDDD',
    ],
    colors: { G: '#55b95b', g: '#89e36e', D: '#8a5b3e', d: '#a66f4d' },
  },
  apple: {
    rows: [
      '....S...',
      '...LGG..',
      '..RRRR..',
      '.RRrRRR.',
      'RRRRRRRR',
      'RRRRRRRR',
      '.RRRRRR.',
      '..RRRR..',
    ],
    colors: { S: '#56341f', L: '#6f4729', G: '#73d96b', R: '#e84e55', r: '#ff9b9f' },
  },
  diamond_sword: {
    rows: [
      '......OO',
      '.....OWW',
      '....OWW.',
      '...OWW..',
      '..OWW...',
      '.GWW....',
      'HGG.....',
      'HH......',
    ],
    colors: { O: '#8ab7c4', W: '#dff9ff', G: '#d0a13d', H: '#66442e' },
  },
  torch: {
    rows: [
      '...Y....',
      '..YOY...',
      '..OYO...',
      '...Y....',
      '...B....',
      '...B....',
      '...B....',
      '...B....',
    ],
    colors: { Y: '#ffe36e', O: '#ff8b3d', B: '#8c623a' },
  },
};

export function PixelItem({ kind, size = 22 }: { kind: PixelKind; size?: number }) {
  const pattern = PIXELS[kind];
  return (
    <svg
      className="pixel-item"
      viewBox="0 0 8 8"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {pattern.rows.flatMap((row, y) =>
        Array.from(row).map((char, x) =>
          char === '.' ? null : (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill={pattern.colors[char] ?? '#ffffff'}
            />
          ),
        ),
      )}
    </svg>
  );
}

export function PixelHeart({ filled }: { filled: boolean }) {
  const color = filled ? '#f15252' : '#35202b';
  const shine = filled ? '#ff8d86' : '#35202b';
  return (
    <svg
      className="pixel-heart"
      viewBox="0 0 7 6"
      width="9"
      height="8"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="1" y="0" width="2" height="1" fill={color} />
      <rect x="4" y="0" width="2" height="1" fill={color} />
      <rect x="0" y="1" width="7" height="2" fill={color} />
      <rect x="1" y="1" width="1" height="1" fill={shine} />
      <rect x="1" y="3" width="5" height="1" fill={color} />
      <rect x="2" y="4" width="3" height="1" fill={color} />
      <rect x="3" y="5" width="1" height="1" fill={color} />
    </svg>
  );
}

export { hashString };
