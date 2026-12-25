import type { CSSProperties, MouseEvent } from 'react';
import type { ClickSpec, HoverSpec } from '../lib/parser';
import {
  accentForSprite,
  describeClick,
  type RenderResult,
  type RenderRun,
} from '../lib/render';
import { PixelHead } from './PixelArt';

interface MessageRunsProps {
  runs: RenderResult['runs'];
  interactive?: boolean;
  onClick?: (event: ClickSpec) => void;
  onInsert?: (text: string) => void;
  onHoverStart?: (hover: HoverSpec, anchor: DOMRect) => void;
  onHoverEnd?: () => void;
}

const FONT_CLASS: Record<string, string> = {
  uniform: 'mm-font-uniform',
  alt: 'mm-font-alt',
  default: 'mm-font-alt',
};

function styleForRun(run: RenderRun): CSSProperties {
  const { style } = run;
  const css: CSSProperties = {
    color: style.color,
    textShadow: style.shadow ?? 'none',
  };
  if (style.bold) css.fontWeight = 700;
  if (style.italic) css.fontStyle = 'italic';
  const decorations: string[] = [];
  if (style.underlined) decorations.push('underline');
  if (style.strikethrough) decorations.push('line-through');
  if (decorations.length > 0) css.textDecorationLine = decorations.join(' ') as CSSProperties['textDecorationLine'];
  if (style.obfuscated) css.animationDelay = `-${(run.text.charCodeAt(0) % 7) * 90}ms`;
  return css;
}

function titleForRun(run: RenderRun, interactive: boolean): string | undefined {
  if (!interactive) return undefined;
  const { click, hover, insertion } = run.style;
  if (hover) return undefined;
  if (insertion) {
    return `Shift + 点击：插入 “${insertion}”`;
  }
  if (click) {
    const info = describeClick(click);
    return `点击测试「${info.label}」· ${info.hint}`;
  }
  return undefined;
}

function classForRun(run: RenderRun, interactive: boolean): string {
  const { style } = run;
  const classes = ['mm-run'];
  if (style.obfuscated) classes.push('mm-obfuscated');
  if (style.placeholder) classes.push(`mm-ph-${style.placeholder}`, 'mm-placeholder');
  if (interactive && style.click) classes.push('mm-clickable');
  if (interactive && style.insertion) classes.push('mm-insertable');
  if (style.font) {
    const key = style.font.toLowerCase().replace(/^minecraft:/, '');
    classes.push(FONT_CLASS[key] ?? 'mm-font-custom');
  }
  return classes.join(' ');
}

/**
 * Renders flattened MiniMessage runs. Styling is inline so nested gradients and
 * event inheritance can be represented precisely without generating CSS classes
 * for every possible style combination.
 */
export function MessageRuns({
  runs,
  interactive = true,
  onClick,
  onInsert,
  onHoverStart,
  onHoverEnd,
}: MessageRunsProps) {
  const handleClick = (event: MouseEvent<HTMLSpanElement>, run: RenderRun) => {
    if (!interactive) return;
    const { click, insertion } = run.style;
    if (insertion && event.shiftKey) {
      event.preventDefault();
      onInsert?.(insertion);
      return;
    }
    if (click) {
      event.preventDefault();
      onClick?.(click);
    }
  };

  return (
    <>
      {runs.map((run, index) => {
        const { style } = run;
        const hoverEnabled = interactive && style.hover !== null;
        const clickable = interactive && (style.click !== null || style.insertion !== null);
        return (
          <span
            // Runs are immutable slices of a document; index + length gives a
            // stable key while adjacent characters share or differ in length.
            key={`${index}-${run.text.length}-${run.text.slice(0, 4)}`}
            className={classForRun(run, interactive)}
            style={styleForRun(run)}
            title={titleForRun(run, interactive)}
            data-mm-click={interactive ? style.click?.action : undefined}
            data-mm-hover={interactive ? style.hover?.action : undefined}
            data-mm-insert={interactive && style.insertion ? 'true' : undefined}
            onClick={clickable ? (event) => handleClick(event, run) : undefined}
            onMouseEnter={
              hoverEnabled
                ? (event) => onHoverStart?.(style.hover!, event.currentTarget.getBoundingClientRect())
                : undefined
            }
            onMouseLeave={hoverEnabled ? () => onHoverEnd?.() : undefined}
          >
            {style.placeholder === 'head' && <PixelHead target={style.placeholderMeta ?? ''} />}
            {style.placeholder === 'sprite' && (
              <span
                className="mm-sprite-icon"
                style={{ background: accentForSprite(style.placeholderMeta ?? '') }}
                aria-hidden="true"
              />
            )}
            {run.text}
          </span>
        );
      })}
    </>
  );
}
