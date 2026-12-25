export interface MessageExample {
  id: string;
  name: string;
  description: string;
  content: string;
  swatch: [string, string, string];
}

export const MESSAGE_EXAMPLES: MessageExample[] = [
  {
    id: 'welcome',
    name: '欢迎使用',
    description: '渐变标题、悬停提示与可点击文字',
    swatch: ['#7CF7C4', '#62A8FF', '#B69CFF'],
    content: [
      "<gradient:#7CF7C4:#62A8FF><bold>MINI</bold></gradient> <gradient:#62A8FF:#B69CFF><bold>MESSAGE</bold></gradient> <gray>Studio</gray>",
      '<gray>用标签，把每一个字符变成作品。</gray>',
      '',
      "<yellow>✦</yellow> <hover:show_text:'<gradient:#FFD76A:#FF8A5B><bold>欢迎来到 MiniMessage 工坊！</bold></gradient><newline><gray>在这里，文字不只是文字。</gray>'><bold><gradient:#FFD76A:#FF8A5B>把鼠标移到这里</gradient></bold></hover> <dark_gray>·</dark_gray> <click:copy_to_clipboard:'/say Hello, MiniMessage!'><underlined><aqua>点击复制示例指令</aqua></underlined></click>",
      '',
      '<gray>按 <key:key.jump> 跳跃，或 <rainbow>让这一行变成彩虹</rainbow>。</gray>',
    ].join('\n'),
  },
  {
    id: 'announcement',
    name: '服务器公告',
    description: '醒目的活动标题、报名按钮与链接',
    swatch: ['#FFD76A', '#FF8A5B', '#FF8FC7'],
    content: [
      '<gradient:#FFD76A:#FF8A5B:#FF8FC7><bold>━━━━━━  夏日庆典  ━━━━━━</bold></gradient>',
      '<white>活动时间：</white><yellow>本周六 20:00</yellow> <dark_gray>|</dark_gray> <white>地点：</white><aqua>主城广场</aqua>',
      '',
      "<hover:show_text:'<yellow>点击即可复制活动指令</yellow>'><click:copy_to_clipboard:'/event join summer'><gradient:#7CF7C4:#62A8FF><bold>[ 立即报名 ]</bold></gradient></click></hover>  <click:open_url:'https://example.com'><underlined><gray>查看详情</gray></underlined></click>",
      '',
      '<gray><italic>期待在庆典上见到你！</italic></gray>',
    ].join('\n'),
  },
  {
    id: 'item',
    name: '物品展示',
    description: 'show_item 物品卡片与装备操作',
    swatch: ['#7CF7C4', '#63E6E2', '#7DD3FC'],
    content: [
      '<gradient:#7CF7C4:#62A8FF><bold>今日推荐装备</bold></gradient>',
      "<hover:show_item:diamond_sword:1:enchantments:'{sharpness:3,knockback:2}'><gradient:#7CF7C4:#7DD3FC><bold>锋利 III · 击退 II 钻石剑</bold></gradient></hover> <dark_gray>×1</dark_gray>",
      '<gray>攻击伤害 </gray><red>7</red><gray> · 攻击速度 </gray><yellow>1.6</yellow>',
      '',
      "<hover:show_text:'<green>点击查看合成配方</green>'><click:run_command:'/recipe diamond_sword'><underlined><green>查看配方</green></underlined></click></hover>  <dark_gray>|</dark_gray>  <click:suggest_command:'/give @s diamond_sword 1'><underlined><gold>填入获取指令</gold></underlined></click>",
    ].join('\n'),
  },
  {
    id: 'rainbow',
    name: '彩虹派对',
    description: 'rainbow、pride、transition 与混淆文字',
    swatch: ['#FF8FC7', '#FFD76A', '#7CF7C4'],
    content: [
      '<rainbow><bold>✧ 彩虹派对 · 一起发光 ✧</bold></rainbow>',
      '<white>欢迎来到 </white><gradient:#FF8FC7:#FFD76A:#7CF7C4:#62A8FF><bold>Color Fest</bold></gradient><white>！</white>',
      '<gray>全场特效：</gray><pride:progress>Progress Pride</pride> <dark_gray>/</dark_gray> <pride:trans>Trans Pride</pride> <dark_gray>/</dark_gray> <transition:#FFD76A:#FF8FC7:0.5>Sunset Glow</transition>',
      "<yellow>✦</yellow> <hover:show_text:'<rainbow>谢谢你来到这里！</rainbow>'><obfuscated>Mystery!</obfuscated></hover> <gray>把鼠标放在神秘文字上</gray>",
    ].join('\n'),
  },
  {
    id: 'menu',
    name: '交互菜单',
    description: '点击动作、悬停说明与 Shift 插入',
    swatch: ['#B69CFF', '#62A8FF', '#5EEAD4'],
    content: [
      '<gradient:#B69CFF:#62A8FF><bold>⚡ 快捷操作面板</bold></gradient>',
      "<click:run_command:'/spawn'><hover:show_text:'<gray>执行：</gray><green>/spawn</green>'><gradient:#7CF7C4:#5EEAD4><bold>[ 回到主城 ]</bold></gradient></hover></click>  <click:suggest_command:'/msg Steve 你好'><hover:show_text:'<gray>将指令填入聊天栏</gray>'><gradient:#FFD76A:#FF8A5B><bold>[ 发送私信 ]</bold></gradient></hover></click>  <click:open_url:'https://example.com'><hover:show_text:'<gray>在浏览器中打开链接</gray>'><gradient:#B69CFF:#FF8FC7><bold>[ 打开网站 ]</bold></gradient></hover></click>",
      '<dark_gray>────────────────────────</dark_gray>',
      '<gray>Shift + 点击这里，把 </gray><insert:/event join><aqua>/event join</aqua></insert><gray> 插入聊天栏。</gray>',
    ].join('\n'),
  },
];

export const WELCOME_EXAMPLE = MESSAGE_EXAMPLES[0];
