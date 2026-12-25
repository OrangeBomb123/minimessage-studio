import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { CATEGORY_LABELS, TAG_DOCS, type TagDoc } from './catalog';
import { HEX_PRESETS, MINECRAFT_COLORS } from './colors';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function withName(template: string, doc: TagDoc, name: string): string {
  if (name === doc.id) return template;
  return template.replace(new RegExp(`^${escapeRegExp(doc.id)}`), name);
}

const directColorOptions: Completion[] = MINECRAFT_COLORS.map((color) =>
  snippetCompletion(`${color.name}>$\{1:文字}</${color.name}>`, {
    label: color.name,
    detail: `颜色 · ${color.label} ${color.hex}`,
    info: `将文字染成 ${color.label}。\n示例：<${color.name}>文字</${color.name}>`,
    type: 'color',
    boost: 3,
  }),
);

const colorClosingOptions: Completion[] = MINECRAFT_COLORS.map((color) => ({
  label: color.name,
  detail: `闭合颜色 · ${color.label}`,
  info: `闭合最近的 <${color.name}> 标签。`,
  type: 'keyword',
  apply: `${color.name}>`,
  boost: 1,
}));

const docOptions: Completion[] = TAG_DOCS.flatMap((doc) => {
  const names = [doc.id, ...doc.aliases];
  const boost = ['bold', 'gradient', 'rainbow', 'hover', 'click', 'color', 'newline'].includes(doc.id) ? 2 : 0;
  return names.map((name) =>
    snippetCompletion(withName(doc.template, doc, name), {
      label: name,
      detail: `${CATEGORY_LABELS[doc.category]} · ${doc.title}`,
      info: `${doc.title}：${doc.summary}\n${doc.description}\n示例：${doc.sample}`,
      type: 'keyword',
      boost,
    }),
  );
});

const hexOptions: Completion[] = [
  ...HEX_PRESETS.map((preset) =>
    snippetCompletion(`#${preset.hex.slice(1)}>$\{1:文字}</#${preset.hex.slice(1)}>`, {
      label: preset.hex,
      detail: `十六进制色 · ${preset.label}`,
      info: `<${preset.hex}>文字</${preset.hex}>`,
      type: 'color',
      boost: 4,
    }),
  ),
];

const closingOptions: Completion[] = [
  ...colorClosingOptions,
  ...TAG_DOCS.filter((doc) => doc.closable).flatMap((doc) =>
    [doc.id, ...doc.aliases].map((name) => ({
      label: name,
      detail: `闭合标签 · ${doc.title}`,
      info: `闭合最近的 <${name}> 标签：</${name}>`,
      type: 'keyword',
      apply: `${name}>`,
      boost: doc.id === 'bold' || doc.id === 'color' || doc.id === 'gradient' ? 2 : 0,
    })),
  ),
];

const openOptions: Completion[] = [...directColorOptions, ...docOptions, ...hexOptions];

const NAME_PATTERN = /<\/?[!#A-Za-z0-9_-]*/;
const VALID_FOR = /^[!#A-Za-z0-9_-]*$/;

/**
 * Completion source that activates after `<` or `</`. It inserts whole,
 * balanced snippets with tab stops, so both the tag and its closing partner
 * arrive together.
 */
export function miniMessageCompletions(context: CompletionContext): CompletionResult | null {
  const match = context.matchBefore(NAME_PATTERN);
  if (!match) return null;
  const text = match.text;
  if (!text.startsWith('<')) return null;

  const closing = text.startsWith('</');
  const from = match.from + (closing ? 2 : 1);

  if (closing) {
    return {
      from,
      options: closingOptions,
      validFor: VALID_FOR,
    };
  }

  // Hex presets only show up once `#` is typed. A lone `<` and a name prefix
  // show named colors, standard tags and curated hex colors.
  if (text.startsWith('<#') && text.length > 2) {
    return {
      from,
      options: hexOptions,
      validFor: VALID_FOR,
    };
  }

  return {
    from,
    options: openOptions,
    validFor: VALID_FOR,
  };
}
