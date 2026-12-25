import { DECORATION_LABELS, DECORATION_TAGS, type Decoration } from './tag-meta';

export type DocCategory = 'style' | 'color' | 'effect' | 'event' | 'data';

export interface TagDoc {
  id: string;
  aliases: string[];
  category: DocCategory;
  title: string;
  summary: string;
  description: string;
  /** A ready-to-insert example. When `body` is present, it is the editable inner text. */
  sample: string;
  body?: string;
  /** CodeMirror snippet inserted after an already-typed `<`. */
  template: string;
  closable: boolean;
  /** A richer example for the cheat sheet, when the insertion sample is too small. */
  example?: string;
  /** Extra inline tags that share the same autocomplete entry. */
  extraCompletions?: string[];
}

export const CATEGORY_LABELS: Record<DocCategory, string> = {
  style: '样式',
  color: '颜色',
  effect: '效果',
  event: '交互',
  data: '数据',
};

const decorationDocs: TagDoc[] = (
  Object.keys(DECORATION_TAGS) as Decoration[]
).map((decoration) => {
  const id = DECORATION_TAGS[decoration];
  const samples: Record<Decoration, string> = {
    bold: '重点文字',
    italic: '强调文字',
    underlined: '下划线文字',
    strikethrough: '划掉的文字',
    obfuscated: '混淆文字',
  };
  const summaries: Record<Decoration, string> = {
    bold: '加粗',
    italic: '斜体',
    underlined: '下划线',
    strikethrough: '删除线',
    obfuscated: '混淆文字',
  };
  const descriptions: Record<Decoration, string> = {
    bold: '为文字开启或关闭粗体。也可以在标签内写 :false，或使用 <!bold> 关闭从外层继承的粗体。',
    italic: '让文字倾斜。使用 <i> 或 <em> 作为简写，<!italic> 可以关闭外层继承的斜体。',
    underlined: '为文字添加下划线，简写为 <u>。',
    strikethrough: '为文字添加删除线，简写为 <st>。',
    obfuscated: '让文字在游戏内随机跳动、难以阅读，简写为 <obf>。网页预览使用轻微闪烁示意。',
  };
  const aliases: Record<Decoration, string[]> = {
    bold: ['b'],
    italic: ['em', 'i'],
    underlined: ['u'],
    strikethrough: ['st'],
    obfuscated: ['obf'],
  };
  return {
    id,
    aliases: aliases[decoration],
    category: 'style' as const,
    title: summaries[decoration],
    summary: DECORATION_LABELS[decoration],
    description: descriptions[decoration],
    sample: `<${id}>${samples[decoration]}</${id}>`,
    body: samples[decoration],
    template: `${id}>$\{1:${samples[decoration]}}</${id}>`,
    closable: true,
  };
});

export const TAG_DOCS: TagDoc[] = [
  ...decorationDocs,
  {
    id: 'reset',
    aliases: [],
    category: 'style',
    title: '重置样式',
    summary: '清除所有格式',
    description:
      '立即清除当前所有颜色、装饰与事件，之后的文字恢复默认样式。reset 没有闭合标签，也会结束之前尚未闭合的样式。',
    sample: '<reset>',
    template: 'reset>',
    closable: false,
    example: '<red><bold>警告：<reset>恢复默认样式',
  },
  {
    id: 'color',
    aliases: ['colour', 'c'],
    category: 'color',
    title: '颜色（完整写法）',
    summary: '命名色或十六进制色',
    description:
      '可读性更好的颜色写法，与 <red>、<#RRGGBB> 等等价。支持全部 16 个 Minecraft 颜色名、grey / dark_grey 拼写以及 #RRGGBB 十六进制颜色。',
    sample: '<color:#7CF7C4>薄荷色文字</color>',
    body: '薄荷色文字',
    template: 'color:$\{1:#7CF7C4}>$\{2:薄荷色文字}</color>',
    closable: true,
    example: '<color:gold>金色文字</color>',
  },
  {
    id: 'shadow',
    aliases: [],
    category: 'effect',
    title: '文字阴影',
    summary: '自定义投影颜色',
    description:
      '自定义文字投影。颜色支持 #RRGGBB 或 #RRGGBBAA，透明度取 0 到 1，省略时为 0.25；<!shadow> 可以关闭继承的投影。',
    sample: '<shadow:#FFD76A:0.5>带阴影的文字</shadow>',
    body: '带阴影的文字',
    template: 'shadow:$\{1:#FFD76A}:$\{2:0.5}>$\{3:带阴影的文字}</shadow>',
    closable: true,
    example: '<shadow:#FFD76A:0.5>暖色阴影</shadow>',
  },
  {
    id: 'gradient',
    aliases: [],
    category: 'effect',
    title: '渐变文字',
    summary: '多色平滑过渡',
    description:
      '在多种颜色之间平滑过渡。最后一位数字会被识别为 phase（-1 到 1），用于移动渐变；颜色可以用命名色或 #RRGGBB，也支持只写 <gradient> 使用彩虹色。',
    sample: '<gradient:#7CF7C4:#62A8FF>渐变文字</gradient>',
    body: '渐变文字',
    template: 'gradient:$\{1:#7CF7C4}:$\{2:#62A8FF}>$\{3:渐变文字}</gradient>',
    closable: true,
    example: '<gradient:#FF8FC7:#FFD76A:#7CF7C4>从樱花到薄荷</gradient>',
  },
  {
    id: 'rainbow',
    aliases: [],
    category: 'effect',
    title: '彩虹文字',
    summary: '流动的彩虹色',
    description:
      '沿色相环为文字上色。可选参数 ! 表示反向，phase 用于旋转色相，例如 <rainbow:!0.5>；不写参数时从红色开始。',
    sample: '<rainbow>彩虹文字</rainbow>',
    body: '彩虹文字',
    template: 'rainbow>$\{1:彩虹文字}</rainbow>',
    closable: true,
    example: '<rainbow>让这一行变成彩虹</rainbow>',
  },
  {
    id: 'transition',
    aliases: [],
    category: 'effect',
    title: '过渡颜色',
    summary: '整段显示渐变中的一色',
    description:
      '与 gradient 接受相同的颜色列表和 phase，但整段内容只显示渐变中的一个颜色。phase 越靠近 -1 越靠前，越靠近 1 越靠后。',
    sample: '<transition:#7CF7C4:#B69CFF:0>过渡文字</transition>',
    body: '过渡文字',
    template: 'transition:$\{1:#7CF7C4}:$\{2:#B69CFF}:$\{3:0}>$\{4:过渡文字}</transition>',
    closable: true,
    example: '<transition:green:gold:0.5>统一变色文字</transition>',
  },
  {
    id: 'pride',
    aliases: [],
    category: 'effect',
    title: '骄傲旗帜',
    summary: '用旗帜配色绘制文字',
    description:
      '使用骄傲旗帜配色绘制文字。可选旗帜名与 phase，例如 <pride:trans>、<pride:bi:0.5>。支持 pride、progress、trans、bi、pan、nb、lesbian、ace、agender、demisexual、genderqueer、genderfluid、intersex、aro、baker、philly、queer、gay、bigender、demigender、femboy。',
    sample: '<pride:pride>骄傲月快乐</pride>',
    body: '骄傲月快乐',
    template: 'pride:$\{1:pride}>$\{2:骄傲月快乐}</pride>',
    closable: true,
    example: '<pride:trans>跨性别骄傲</pride>',
  },
  {
    id: 'hover',
    aliases: [],
    category: 'event',
    title: '悬停提示',
    summary: '鼠标移入时显示内容',
    description:
      '鼠标悬停时显示的内容。show_text 的值是一段 MiniMessage；show_item 显示物品卡片；show_entity 显示实体信息。参数含空格、冒号或尖括号时，请用成对的单引号或双引号包住。',
    sample: "<hover:show_text:'<yellow>这是一段提示</yellow>'>把鼠标移到这里</hover>",
    body: '把鼠标移到这里',
    template: "hover:show_text:'<yellow>$\{1:这是一段提示}</yellow>'>$\{2:把鼠标移到这里}</hover>",
    closable: true,
    example: "<hover:show_text:'<red>暴击率 +15%</red><newline><gray>稀有武器</gray>'>悬停查看属性</hover>",
  },
  {
    id: 'click',
    aliases: [],
    category: 'event',
    title: '点击事件',
    summary: '让文字可以交互',
    description:
      '把点击动作绑定到一段文字。动作包括 open_url、run_command、suggest_command、copy_to_clipboard、change_page、open_file、custom。参数含空格或冒号时请用引号包裹；预览中 run_command 只演示动作，不会真的执行。',
    sample: "<click:open_url:'https://example.com'>点击这里</click>",
    body: '点击这里',
    template: "click:$\{1:open_url}:'$\{2:https://example.com}'>$\{3:点击这里}</click>",
    closable: true,
    example: "<click:run_command:'/spawn'><green>点击回到主城</green></click>",
  },
  {
    id: 'insert',
    aliases: [],
    category: 'event',
    title: 'Shift 点击插入',
    summary: '按住 Shift 点击填入文本',
    description:
      '按住 Shift 点击这段文字时，客户端会把指定文本插入聊天栏。网页预览会用“已复制插入文本”来模拟这一行为。',
    sample: '<insert:/spawn>Shift + 点击这里</insert>',
    body: 'Shift + 点击这里',
    template: 'insert:$\{1:/spawn}>$\{2:Shift + 点击这里}</insert>',
    closable: true,
  },
  {
    id: 'newline',
    aliases: ['br'],
    category: 'data',
    title: '换行',
    summary: '插入一个换行',
    description: '在当前位置插入换行，简写为 <br>。它是无内容标签，不需要闭合。',
    sample: '<newline>',
    template: 'newline>',
    closable: false,
    example: '第一行<newline>第二行',
  },
  {
    id: 'key',
    aliases: [],
    category: 'data',
    title: '按键提示',
    summary: '显示按键绑定',
    description:
      '显示客户端当前绑定的按键名，例如 <key:key.jump> 会显示为“空格”。它不需要闭合，预览内置了常用按键的中文名称。',
    sample: '<key:key.jump>',
    template: 'key:$\{1:key.jump}>',
    closable: false,
  },
  {
    id: 'lang',
    aliases: ['tr', 'translate'],
    category: 'data',
    title: '本地化文本',
    summary: '使用客户端翻译键',
    description:
      '使用客户端语言文件翻译指定键，可在后面追加替换参数。预览内置了常用键的中文示例，其余键会直接显示键名。它是无内容标签，不需要闭合。',
    sample: '<lang:block.minecraft.diamond_block>',
    template: 'lang:$\{1:block.minecraft.diamond_block}>',
    closable: false,
    example: "You should get a <lang:block.minecraft.diamond_block>!",
  },
  {
    id: 'lang_or',
    aliases: ['tr_or', 'translate_or'],
    category: 'data',
    title: '带回退的本地化',
    summary: '找不到翻译时显示回退文本',
    description:
      '优先使用客户端翻译，找不到对应键时显示你提供的回退文本，之后可以继续附加替换参数。它是无内容标签，不需要闭合。',
    sample: "<lang_or:my.custom.key:'自定义物品'>",
    template: "lang_or:$\{1:my.custom.key}:'$\{2:自定义物品}'>",
    closable: false,
  },
  {
    id: 'selector',
    aliases: ['sel'],
    category: 'data',
    title: '实体选择器',
    summary: '显示选择器匹配结果',
    description:
      '显示服务端解析的实体选择器结果，可追加一个分隔符参数。预览无法连接服务器，因此只展示选择器本身。它是无内容标签，不需要闭合。',
    sample: '<selector:@e[limit=5]>',
    template: 'selector:$\{1:@e[limit=5]}>',
    closable: false,
    example: "Hello <selector:@e[limit=5]>, I'm <selector:@s>!",
  },
  {
    id: 'score',
    aliases: [],
    category: 'data',
    title: '计分板数值',
    summary: '显示服务端分数',
    description:
      '显示服务端计分板的值。预览无法连接服务器，因此以“持有者 · 目标”作为占位。它是无内容标签，不需要闭合。',
    sample: '<score:Steve:points>',
    template: 'score:$\{1:Steve}:$\{2:points}>',
    closable: false,
  },
  {
    id: 'nbt',
    aliases: ['data'],
    category: 'data',
    title: 'NBT 数据',
    summary: '读取方块、实体或存储数据',
    description:
      "读取方块、实体或存储中的 NBT 并显示。格式为 <nbt:block|entity|storage:id:path[:separator][:interpret]>。预览仅展示数据源、ID 与路径。",
    sample: "<nbt:entity:'@s':Health>",
    template: "nbt:entity:'$\{1:@s}':$\{2:Health}>",
    closable: false,
  },
  {
    id: 'sprite',
    aliases: [],
    category: 'data',
    title: '精灵图',
    summary: '插入图集里的图标',
    description:
      '在指定图集中插入一个精灵图，格式为 <sprite[:atlas]:sprite>。预览以带框架的占位文字代替实际贴图。',
    sample: '<sprite:blocks:block/stone>',
    template: 'sprite:$\{1:blocks}:$\{2:block/stone}>',
    closable: false,
  },
  {
    id: 'head',
    aliases: [],
    category: 'data',
    title: '玩家头像',
    summary: '显示玩家皮肤头像',
    description:
      '显示玩家头像，可以用玩家名、UUID 或皮肤路径指定，并可选择是否显示外层皮肤（默认 true）。预览以像素头像和名称示意。',
    sample: '<head:Steve>',
    template: 'head:$\{1:Steve}>',
    closable: false,
    example: '<head:Steve> <head:entity/player/slim/alex:false>',
  },
  {
    id: 'font',
    aliases: [],
    category: 'data',
    title: '字体',
    summary: '切换文字字体',
    description:
      '切换到指定字体，例如 <font:uniform>、<font:alt> 或自定义字体 ID。预览中 uniform 以等宽字体示意，alt 与自定义字体回退为默认字体。',
    sample: '<font:uniform>等宽文字</font>',
    body: '等宽文字',
    template: 'font:$\{1:uniform}>$\{2:等宽文字}</font>',
    closable: true,
  },
];

export const COMMON_DOC_IDS = ['bold', 'gradient', 'rainbow', 'hover', 'click', 'reset'];

export const SIDEBAR_CATEGORIES = [
  { id: 'common', label: '常用' },
  { id: 'color', label: '颜色' },
  { id: 'style', label: '样式' },
  { id: 'effect', label: '效果' },
  { id: 'event', label: '交互' },
  { id: 'data', label: '数据' },
] as const;

export type SidebarCategory = (typeof SIDEBAR_CATEGORIES)[number]['id'];

export function docsForCategory(category: Exclude<SidebarCategory, 'common' | 'color'>): TagDoc[] {
  return TAG_DOCS.filter((doc) => doc.category === category);
}

export const COMMON_DOCS: TagDoc[] = COMMON_DOC_IDS.map((id) => TAG_DOCS.find((doc) => doc.id === id)!).filter(
  Boolean,
);

export const DOC_BY_ID = new Map(TAG_DOCS.map((doc) => [doc.id, doc]));

/** Help sections shown in the cheat sheet modal. */
export const HELP_SECTIONS: { id: string; title: string; subtitle: string; docs: string[] }[] = [
  {
    id: 'basics',
    title: '基础与样式',
    subtitle: '闭合规则、转义与文字装饰',
    docs: ['bold', 'italic', 'underlined', 'strikethrough', 'obfuscated', 'reset'],
  },
  {
    id: 'colors',
    title: '颜色与动态上色',
    subtitle: '命名色、十六进制、渐变与旗帜',
    docs: ['color', 'gradient', 'rainbow', 'transition', 'pride', 'shadow'],
  },
  {
    id: 'interaction',
    title: '让文字可交互',
    subtitle: '点击、悬停与 Shift 插入',
    docs: ['click', 'hover', 'insert'],
  },
  {
    id: 'data',
    title: '数据与占位标签',
    subtitle: '由客户端或服务端解析的内容',
    docs: ['newline', 'key', 'lang', 'lang_or', 'selector', 'score', 'nbt', 'sprite', 'head', 'font'],
  },
];

export const HELP_TIPS: { title: string; text: string }[] = [
  {
    title: '宽松模式',
    text: 'Adventure 默认不要求闭合标签：<yellow>Hi <blue>there 会在结尾自动闭合。未闭合的标签仍可正常使用；若目标环境开启 strict 模式，请补齐 </tag>。',
  },
  {
    title: '转义字符',
    text: '在普通文本中用 \\< 显示字面量 <，用 \\\\ 显示反斜杠；在引号参数中，用 \\\' 或 \\" 转义引号。其他位置的反斜杠会原样显示。',
  },
  {
    title: '引号参数',
    text: "包含冒号、空格或尖括号的参数请用成对的单引号或双引号包住，例如 <hover:show_text:'<yellow>你好</yellow>'>。",
  },
];

export const PRIDE_QUICK_GUIDE = [
  'pride',
  'progress',
  'trans',
  'bi',
  'pan',
  'nb',
  'lesbian',
  'ace',
  'gay',
];
