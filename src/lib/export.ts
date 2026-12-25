import type { HoverSpec } from './parser';
import { renderMiniMessage, type RenderResult, type RenderStyle } from './render';

type JsonObject = Record<string, unknown>;

function namespacedId(value: string): string {
  return value.includes(':') ? value : `minecraft:${value}`;
}

function entityUuid(value: string): string {
  // Vanilla expects a 128-bit UUID in its compact form. A short test value is
  // expanded deterministically so the exported JSON remains structurally valid.
  if (/^[0-9a-fA-F]{32}$/.test(value)) return value;
  let hex = '';
  for (let i = 0; i < value.length; i += 1) {
    hex += value.charCodeAt(i).toString(16).padStart(4, '0');
  }
  return (hex + '0'.repeat(32)).slice(0, 32);
}

function hoverToJson(hover: HoverSpec): JsonObject {
  switch (hover.action) {
    case 'show_text':
      return {
        action: 'show_text',
        contents: buildComponentObject(renderMiniMessage(hover.text)),
      };
    case 'show_item': {
      // Modern component JSON only needs the item id and stack count; preview
      // metadata such as enchantment hints is not part of the vanilla hover
      // payload, so it is intentionally omitted from the exported component.
      return {
        action: 'show_item',
        contents: {
          id: namespacedId(hover.itemType),
          count: hover.count,
        },
      };
    }
    case 'show_entity': {
      const contents: JsonObject = {
        type: namespacedId(hover.entityType),
        id: entityUuid(hover.uuid),
      };
      if (hover.name) contents.name = { text: hover.name };
      return { action: 'show_entity', contents };
    }
  }
}

function styleToJson(style: RenderStyle): JsonObject {
  const result: JsonObject = { color: style.color.toLowerCase() };
  if (style.bold) result.bold = true;
  if (style.italic) result.italic = true;
  if (style.underlined) result.underlined = true;
  if (style.strikethrough) result.strikethrough = true;
  if (style.obfuscated) result.obfuscated = true;
  if (style.font) result.font = namespacedId(style.font);
  if (style.insertion !== null) result.insertion = style.insertion;
  if (style.click) {
    result.clickEvent = { action: style.click.action, value: style.click.value };
  }
  if (style.hover) {
    result.hoverEvent = hoverToJson(style.hover);
  }
  return result;
}

function buildComponentObject(result: RenderResult): JsonObject {
  const extra: JsonObject[] = [];
  for (const run of result.runs) {
    extra.push({ text: run.text, ...styleToJson(run.style) });
  }
  return { text: '', extra };
}

/**
 * Export a compact, modern Minecraft text-component JSON tree for the rendered
 * preview. Gradients are flattened to per-run hex colors, which every client
 * understands. Tags resolved by a server (selector, score, nbt, sprite, head)
 * are represented by their preview fallback text.
 */
export function buildComponentJson(result: RenderResult): JsonObject {
  return buildComponentObject(result);
}

export function componentJsonToString(result: RenderResult): string {
  return JSON.stringify(buildComponentJson(result), null, 2);
}
