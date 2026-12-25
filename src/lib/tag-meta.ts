import { isHexColor, namedColor, type MinecraftColor } from './colors';

export type TagType =
  | 'color'
  | 'colorVerbose'
  | 'decoration'
  | 'shadow'
  | 'reset'
  | 'newline'
  | 'gradient'
  | 'rainbow'
  | 'transition'
  | 'pride'
  | 'click'
  | 'hover'
  | 'insert'
  | 'font'
  | 'key'
  | 'lang'
  | 'langOr'
  | 'selector'
  | 'score'
  | 'nbt'
  | 'sprite'
  | 'head'
  | 'unknown';

export type Decoration = 'bold' | 'italic' | 'underlined' | 'strikethrough' | 'obfuscated';

export type TagCategory = 'color' | 'style' | 'effect' | 'event' | 'data' | 'special' | 'unknown';

export interface TagClassification {
  type: TagType;
  /** The canonical identity used to match opening and closing tags across aliases. */
  closeKey: string | null;
  category: TagCategory;
  closable: boolean;
  negated: boolean;
  color?: MinecraftColor;
  hex?: string;
  decoration?: Decoration;
}

export const DECORATION_ALIASES: Record<string, Decoration> = {
  bold: 'bold',
  b: 'bold',
  italic: 'italic',
  em: 'italic',
  i: 'italic',
  underlined: 'underlined',
  u: 'underlined',
  strikethrough: 'strikethrough',
  st: 'strikethrough',
  obfuscated: 'obfuscated',
  obf: 'obfuscated',
};

export const DECORATION_LABELS: Record<Decoration, string> = {
  bold: '加粗',
  italic: '斜体',
  underlined: '下划线',
  strikethrough: '删除线',
  obfuscated: '混淆文字',
};

export const DECORATION_TAGS: Record<Decoration, string> = {
  bold: 'bold',
  italic: 'italic',
  underlined: 'underlined',
  strikethrough: 'strikethrough',
  obfuscated: 'obfuscated',
};

const CATEGORY_BY_TYPE: Record<TagType, TagCategory> = {
  color: 'color',
  colorVerbose: 'color',
  decoration: 'style',
  shadow: 'effect',
  reset: 'style',
  newline: 'data',
  gradient: 'effect',
  rainbow: 'effect',
  transition: 'effect',
  pride: 'effect',
  click: 'event',
  hover: 'event',
  insert: 'event',
  font: 'data',
  key: 'data',
  lang: 'data',
  langOr: 'data',
  selector: 'data',
  score: 'data',
  nbt: 'data',
  sprite: 'data',
  head: 'data',
  unknown: 'unknown',
};

/** Tag names that are valid on a closing tag after alias normalisation. */
export const CLOSE_KEY_TO_TYPE: Record<string, TagType> = {
  color: 'colorVerbose',
  shadow: 'shadow',
  gradient: 'gradient',
  rainbow: 'rainbow',
  transition: 'transition',
  pride: 'pride',
  click: 'click',
  hover: 'hover',
  insert: 'insert',
  font: 'font',
};

/** Resolve a raw tag name (without angle brackets) into editor/parser metadata. */
export function classifyTag(rawName: string): TagClassification {
  const lower = rawName.toLowerCase();
  const unknown: TagClassification = {
    type: 'unknown',
    closeKey: null,
    category: 'unknown',
    closable: false,
    negated: false,
  };

  if (lower.startsWith('!')) {
    const positive = lower.slice(1);
    const decoration = DECORATION_ALIASES[positive];
    if (decoration) {
      return {
        type: 'decoration',
        closeKey: decoration,
        category: 'style',
        closable: true,
        negated: true,
        decoration,
      };
    }
    if (positive === 'shadow') {
      return {
        type: 'shadow',
        closeKey: 'shadow',
        category: 'effect',
        closable: true,
        negated: true,
      };
    }
    return unknown;
  }

  const decoration = DECORATION_ALIASES[lower];
  if (decoration) {
    return {
      type: 'decoration',
      closeKey: decoration,
      category: 'style',
      closable: true,
      negated: false,
      decoration,
    };
  }

  const named = namedColor(lower);
  if (named) {
    return {
      type: 'color',
      closeKey: `color:${named.name}`,
      category: 'color',
      closable: true,
      negated: false,
      color: named,
      hex: named.hex,
    };
  }

  if (lower.startsWith('#') && isHexColor(lower)) {
    const hex = lower.toUpperCase();
    return {
      type: 'color',
      closeKey: `color:${hex}`,
      category: 'color',
      closable: true,
      negated: false,
      hex,
    };
  }

  let type: TagType = 'unknown';
  let closeKey: string | null = null;

  switch (lower) {
    case 'color':
    case 'colour':
    case 'c':
      type = 'colorVerbose';
      closeKey = 'color';
      break;
    case 'shadow':
      type = 'shadow';
      closeKey = 'shadow';
      break;
    case 'reset':
      type = 'reset';
      break;
    case 'newline':
    case 'br':
      type = 'newline';
      break;
    case 'gradient':
      type = 'gradient';
      closeKey = 'gradient';
      break;
    case 'rainbow':
      type = 'rainbow';
      closeKey = 'rainbow';
      break;
    case 'transition':
      type = 'transition';
      closeKey = 'transition';
      break;
    case 'pride':
      type = 'pride';
      closeKey = 'pride';
      break;
    case 'click':
      type = 'click';
      closeKey = 'click';
      break;
    case 'hover':
      type = 'hover';
      closeKey = 'hover';
      break;
    case 'insert':
      type = 'insert';
      closeKey = 'insert';
      break;
    case 'font':
      type = 'font';
      closeKey = 'font';
      break;
    case 'key':
      type = 'key';
      break;
    case 'lang':
    case 'tr':
    case 'translate':
      type = 'lang';
      closeKey = 'lang';
      break;
    case 'lang_or':
    case 'tr_or':
    case 'translate_or':
      type = 'langOr';
      closeKey = 'langOr';
      break;
    case 'selector':
    case 'sel':
      type = 'selector';
      closeKey = 'selector';
      break;
    case 'score':
      type = 'score';
      break;
    case 'nbt':
    case 'data':
      type = 'nbt';
      break;
    case 'sprite':
      type = 'sprite';
      break;
    case 'head':
      type = 'head';
      break;
    default:
      break;
  }

  if (type === 'unknown') return unknown;

  return {
    type,
    closeKey,
    category: CATEGORY_BY_TYPE[type],
    closable:
      closeKey !== null &&
      !['reset', 'newline', 'key', 'lang', 'langOr', 'selector', 'score', 'nbt', 'sprite', 'head'].includes(type),
    negated: false,
  };
}

export function isKnownTag(rawName: string): boolean {
  return classifyTag(rawName).type !== 'unknown';
}

export const DEFAULT_KEY_LABELS: Record<string, string> = {
  'key.jump': '空格',
  'key.forward': 'W',
  'key.left': 'A',
  'key.back': 'S',
  'key.right': 'D',
  'key.attack': '左键',
  'key.use': '右键',
  'key.sneak': 'Shift',
  'key.sprint': 'Ctrl',
  'key.inventory': 'E',
  'key.drop': 'Q',
  'key.chat': 'T',
  'key.playerlist': 'Tab',
  'key.swapHands': 'F',
  'key.pickItem': '中键',
  'key.advancements': 'L',
  'key.command': '/',
  'key.socialScreen': 'P',
};

export const KEY_LABEL_ALIASES: Record<string, string> = {
  'key.jump': 'key.jump',
  'key.forward': 'key.forward',
  'key.left': 'key.left',
  'key.back': 'key.back',
  'key.right': 'key.right',
  'key.attack': 'key.attack',
  'key.use': 'key.use',
  'key.sneak': 'key.sneak',
  'key.sprint': 'key.sprint',
  'key.inventory': 'key.inventory',
  'key.drop': 'key.drop',
  'key.chat': 'key.chat',
  'key.playerlist': 'key.playerlist',
  'key.swapOffhand': 'key.swapHands',
  'key.pickItem': 'key.pickItem',
  'key.advancements': 'key.advancements',
  'key.command': 'key.command',
  'key.socialScreen': 'key.socialScreen',
};

/** Common language keys that make the preview feel native without a server locale. */
export const DEFAULT_TRANSLATIONS: Record<string, string> = {
  'block.minecraft.diamond_block': '钻石块',
  'block.minecraft.stone': '石头',
  'block.minecraft.dirt': '泥土',
  'block.minecraft.cobblestone': '圆石',
  'block.minecraft.grass_block': '草方块',
  'block.minecraft.oak_planks': '橡木木板',
  'block.minecraft.gold_block': '金块',
  'block.minecraft.iron_block': '铁块',
  'block.minecraft.emerald_block': '绿宝石块',
  'block.minecraft.glowstone': '荧石',
  'item.minecraft.diamond': '钻石',
  'item.minecraft.diamond_sword': '钻石剑',
  'item.minecraft.apple': '苹果',
  'item.minecraft.golden_apple': '金苹果',
  'item.minecraft.iron_sword': '铁剑',
  'item.minecraft.emerald': '绿宝石',
  'item.minecraft.bread': '面包',
  'entity.minecraft.player': '玩家',
  'entity.minecraft.creeper': '苦力怕',
  'entity.minecraft.zombie': '僵尸',
  'entity.minecraft.villager': '村民',
  'entity.minecraft.ender_dragon': '末影龙',
  'commands.drop.success.single': '已将 %s 个 %s 加入物品栏',
  'commands.drop.success.multiple': '已将 %s 个物品给予 %s 个玩家',
  'commands.give.success.single': '已将 %s 个 %s 给予 %s',
  'chat.type.text': '<%s> %s',
  'multiplayer.player.joined': '%s加入了游戏',
  'multiplayer.player.left': '%s离开了游戏',
  'death.attack.generic': '%s死了',
  'gui.done': '完成',
  'gui.cancel': '取消',
  'gui.back': '返回',
  'gui.toTitle': '回到标题屏幕',
  'menu.game': '游戏菜单',
  'menu.returnToGame': '回到游戏',
  'options.title': '选项…',
};

export const ITEM_LABELS: Record<string, string> = {
  diamond_sword: '钻石剑',
  diamond: '钻石',
  diamond_block: '钻石块',
  stone: '石头',
  cobblestone: '圆石',
  dirt: '泥土',
  grass_block: '草方块',
  golden_apple: '金苹果',
  apple: '苹果',
  emerald: '绿宝石',
  emerald_block: '绿宝石块',
  iron_sword: '铁剑',
  bread: '面包',
  torch: '火把',
  book: '书',
  enchanted_book: '附魔书',
  ender_pearl: '末影珍珠',
  nether_star: '下界之星',
  potion: '药水',
  bow: '弓',
  arrow: '箭',
  map: '地图',
  compass: '指南针',
  clock: '时钟',
  oak_planks: '橡木木板',
  iron_ingot: '铁锭',
  gold_ingot: '金锭',
  redstone: '红石',
};

export const ITEM_COLORS: Record<string, string> = {
  diamond: '#63e6e2',
  diamond_sword: '#63e6e2',
  diamond_block: '#63e6e2',
  emerald: '#52e68b',
  emerald_block: '#52e68b',
  golden_apple: '#ffd45a',
  apple: '#ef5350',
  gold_ingot: '#ffd45a',
  grass_block: '#6dbb52',
  dirt: '#8a5d42',
  stone: '#8c99a8',
  cobblestone: '#8c99a8',
  iron_sword: '#c9d4df',
  bread: '#ddab6b',
  torch: '#ffd45a',
  book: '#b68b5d',
  enchanted_book: '#b48cff',
  ender_pearl: '#46c5b7',
  nether_star: '#fff2ae',
  potion: '#ff8fc7',
  bow: '#c7a36a',
  arrow: '#dfe8ef',
  redstone: '#f45b5b',
  default: '#b3bfd0',
};

export function itemDisplayName(itemType: string): string {
  const key = itemType.replace(/^minecraft:/, '');
  if (ITEM_LABELS[key]) return ITEM_LABELS[key];
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function itemColor(itemType: string): string {
  const key = itemType.replace(/^minecraft:/, '');
  return ITEM_COLORS[key] ?? ITEM_COLORS.default;
}

export function entityDisplayName(entityType: string): string {
  const key = entityType.replace(/^minecraft:/, '');
  const langKey = `entity.minecraft.${key}`;
  if (DEFAULT_TRANSLATIONS[langKey]) return DEFAULT_TRANSLATIONS[langKey];
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
