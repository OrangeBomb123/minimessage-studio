import { describe, expect, it } from 'vitest';
import { TAG_DOCS } from '../catalog';
import { MESSAGE_EXAMPLES } from '../examples';
import { componentJsonToString } from '../export';
import { lexMiniMessage, offsetToLineColumn, parseMiniMessage } from '../parser';
import { renderMiniMessage, renderParsed } from '../render';

const errors = (source: string) =>
  parseMiniMessage(source).diagnostics.filter((diag) => diag.severity === 'error');
const styleAt = (result: ReturnType<typeof renderMiniMessage>, index: number) => {
  let offset = 0;
  for (const run of result.runs) {
    const length = Array.from(run.text).length;
    if (index < offset + length) return run.style;
    offset += length;
  }
  return undefined;
};

describe('MiniMessage lexer', () => {
  it('splits quoted arguments that contain colons and angle brackets', () => {
    const tokens = lexMiniMessage("<hover:show_text:'<red>a:b > c</red>'><click:open_url:'https://example.com/a:b'>go</click></hover>");
    const tags = tokens.filter((token) => token.kind === 'tag');
    const hover = tags[0];
    expect(hover.kind === 'tag' && hover.args.map((arg) => arg.value)).toEqual([
      'show_text',
      '<red>a:b > c</red>',
    ]);
    const click = tags[1];
    expect(click.kind === 'tag' && click.args[1].value).toBe('https://example.com/a:b');
    expect(click.kind === 'tag' && click.args[1].quoted).toBe(true);
  });

  it('does not treat an apostrophe inside an unquoted argument as a quote', () => {
    const parsed = parseMiniMessage('<hover:show_text:It\'s fine>hover me</hover>');
    expect(errors('<hover:show_text:It\'s fine>hover me</hover>')).toHaveLength(0);
    const hover = parsed.root.children[0];
    expect(hover.type === 'element' && hover.payload.kind === 'hover' && hover.payload.event).toEqual({
      action: 'show_text',
      text: "It's fine",
    });
  });

  it('unescapes quoted arguments and plain text escapes', () => {
    const parsed = parseMiniMessage("<click:run_command:'/say It\\'s fine\\\\'>\\<red>not red</red>");
    const click = parsed.root.children[0];
    expect(click.type === 'element' && click.payload.kind === 'click' && click.payload.event).toEqual({
      action: 'run_command',
      value: "/say It's fine\\",
    });
    expect(renderParsed(parsed).plainText).toBe('<red>not red');
    expect(parsed.diagnostics.filter((diag) => diag.severity === 'warning')).toHaveLength(1);
  });
});

describe('MiniMessage parser and diagnostics', () => {
  it('auto-closes unclosed tags and reports an info diagnostic', () => {
    const parsed = parseMiniMessage('<yellow>Hello <blue>World');
    expect(parsed.diagnostics.filter((diag) => diag.severity === 'error')).toHaveLength(0);
    expect(parsed.diagnostics.some((diag) => diag.code === 'auto_closed_tags')).toBe(true);
    const result = renderParsed(parsed);
    expect(result.plainText).toBe('Hello World');
    expect(result.runs[0].style.color).toBe('#FFFF55');
    expect(result.runs.find((run) => run.text.includes('World'))?.style.color).toBe('#5555FF');
  });

  it('closes inner tags when an outer closing tag appears', () => {
    const parsed = parseMiniMessage('<red>A<bold><italic>B</red>C');
    const runs = renderParsed(parsed).runs;
    expect(runs.map((run) => run.text).join('')).toBe('ABC');
    expect(runs.find((run) => run.text === 'A')?.style.bold).toBe(false);
    expect(runs.find((run) => run.text === 'B')?.style.bold).toBe(true);
    expect(runs.find((run) => run.text === 'C')?.style.color).toBe('#FFFFFF');
    expect(parsed.diagnostics.some((diag) => diag.severity === 'warning')).toBe(false);
  });

  it('ignores unknown tags but keeps their contents', () => {
    const parsed = parseMiniMessage('<foo>Hello</foo> <red>world</red>');
    expect(renderParsed(parsed).plainText).toBe('Hello world');
    expect(parsed.diagnostics.filter((diag) => diag.severity === 'warning')).toHaveLength(2);
    expect(errors('<foo>Hello</foo>')).toHaveLength(0);
  });

  it('reports invalid hex colors without throwing', () => {
    const parsed = parseMiniMessage('<#FFF>oops</#FFF> <#GGGGGG>bad</#GGGGGG>');
    expect(parsed.diagnostics.filter((diag) => diag.severity === 'error').map((diag) => diag.code)).toEqual([
      'invalid_hex_color',
      'invalid_hex_color',
    ]);
    expect(renderParsed(parsed).plainText).toBe('oops bad');
  });

  it('reports malformed unterminated tags and still renders the remainder', () => {
    const parsed = parseMiniMessage('before <red>after');
    const last = parsed.root.children[parsed.root.children.length - 1];
    expect(last.type === 'element' && last.payload.kind).toBe('color');
    const broken = parseMiniMessage('before <red');
    expect(broken.diagnostics.some((diag) => diag.code === 'unterminated_tag')).toBe(true);
    expect(renderParsed(broken).plainText).toBe('before <red');
  });

  it('ignores unmatched closing tags with a warning', () => {
    const parsed = parseMiniMessage('plain </red> text');
    expect(renderParsed(parsed).plainText).toBe('plain  text');
    expect(parsed.diagnostics[0].code).toBe('unmatched_closing_tag');
    expect(parsed.diagnostics[0].severity).toBe('warning');
  });

  it('matches aliases when closing', () => {
    const parsed = parseMiniMessage('<b>one</bold> <i>two</em> <grey>three</gray> <color:red>four</c>');
    expect(parsed.diagnostics.filter((diag) => diag.severity !== 'info')).toHaveLength(0);
    const result = renderParsed(parsed);
    expect(result.plainText).toBe('one two three four');
    expect(result.runs[0].style.bold).toBe(true);
    expect(result.runs.find((run) => run.text.includes('two'))?.style.italic).toBe(true);
    expect(result.runs.find((run) => run.text.includes('three'))?.style.color).toBe('#AAAAAA');
    expect(result.runs.find((run) => run.text.includes('four'))?.style.color).toBe('#FF5555');
  });

  it('accepts arguments on closing tags as shown in the official docs', () => {
    const parsed = parseMiniMessage('<color:yellow>Hello <color:blue>World</color:blue>!</color:yellow>');
    expect(parsed.diagnostics).toHaveLength(0);
    const result = renderParsed(parsed);
    expect(result.plainText).toBe('Hello World!');
    expect(styleAt(result, 0)?.color).toBe('#FFFF55');
    expect(styleAt(result, 6)?.color).toBe('#5555FF');
    expect(styleAt(result, 11)?.color).toBe('#FFFF55');
  });

  it('supports decorated off-switches and negation', () => {
    const result = renderMiniMessage('<bold>A<bold:false>B<!bold>C</bold>D');
    expect(styleAt(result, 0)?.bold).toBe(true);
    expect(styleAt(result, 1)?.bold).toBe(false);
    expect(styleAt(result, 2)?.bold).toBe(false);
    // </bold> closes the most recent bold tag (the <!bold> frame), so D still
    // inherits the active <bold:false> from its parent.
    expect(styleAt(result, 3)?.bold).toBe(false);
  });

  it('creates useful argument validation errors', () => {
    expect(errors('<color:nope>x</color>')[0].code).toBe('invalid_color');
    expect(errors('<gradient:red:blue:oops>x</gradient>')[0].code).toBe('invalid_color');
    expect(errors('<click:nope:x>x</click>')[0].code).toBe('unknown_click_action');
    expect(errors('<hover:show_text>x</hover>')[0].code).toBe('missing_hover_text');
    expect(errors('<shadow:red:2>x</shadow>')[0].code).toBe('invalid_shadow_alpha');
    expect(errors('<rainbow:?bad>x</rainbow>')[0].code).toBe('invalid_phase');
    expect(errors('<bold:maybe>x</bold>')[0].code).toBe('invalid_boolean');
  });

  it('converts offsets to 1-based line and column', () => {
    expect(offsetToLineColumn('abc\ndef\nghi', 0)).toEqual({ line: 1, column: 1 });
    expect(offsetToLineColumn('abc\ndef\nghi', 5)).toEqual({ line: 2, column: 2 });
    expect(offsetToLineColumn('abc\ndef\nghi', 8)).toEqual({ line: 3, column: 1 });
  });

  it('never throws or reports out-of-range spans on arbitrary fragments', () => {
    const fragments = [
      '<', '>', '/', '\\', ':', "'", '"', '\n', ' ', 'red', 'bold', 'gradient', 'click', 'hover',
      'show_text', 'open_url', 'run_command', '[', ']', '#FF0000', '#FFF', '中文', 'test', '!', '0.5',
      '<red>', '</red>', "<click:open_url:'", "'>", '<gradient:red:blue>', '</gradient>', '<br>',
    ];
    let seed = 20261225;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let iteration = 0; iteration < 250; iteration += 1) {
      const length = 4 + Math.floor(random() * 36);
      let source = '';
      for (let i = 0; i < length; i += 1) {
        source += fragments[Math.floor(random() * fragments.length)];
      }
      const parsed = parseMiniMessage(source);
      for (const diagnostic of parsed.diagnostics) {
        expect(diagnostic.from, source).toBeGreaterThanOrEqual(0);
        expect(diagnostic.to, source).toBeGreaterThanOrEqual(diagnostic.from);
        expect(diagnostic.to, source).toBeLessThanOrEqual(source.length);
      }
      const rendered = renderParsed(parsed);
      expect(typeof rendered.plainText).toBe('string');
    }
  });

  it('accepts examples from the official MiniMessage format documentation', () => {
    const samples = [
      '<red>This is a <green>test!',
      '<color:yellow>Hello <color:blue>World</color:blue>!',
      '<shadow:yellow>Hello <shadow:aqua:0.5>World</shadow>!',
      '<yellow><bold>Hello <reset>world!',
      '<click:run_command:/seed>Click</click> to show the world seed!',
      'Click <click:copy_to_clipboard:Haha you rock> this </click>to copy your score!',
      "<hover:show_text:'<red>test'>TEST",
      "<hover:show_item:diamond_sword:1:enchantments:'{sharpness:3,knockback:2}'>Very sharp sword!</hover>",
      'Press <red><key:key.jump> to jump!',
      'You should get a <lang:block.minecraft.diamond_block>!',
      "<lang:commands.drop.success.single:'<red>1':'<blue>Stone'>!",
      "<lang_or:block.minecraft.diamond_block:'Dirt Block'>!",
      'Shift-click <insert:test>this</insert> to insert!',
      '<yellow>Woo: <rainbow:!2>||||||||||||||||||||||||</rainbow>!',
      '<yellow>Woo: <gradient:#5e4fa2:#f79459:red>||||||||||||||||||||||||</gradient>!',
      '<transition:#00ff00:#ff0000:0>|||||||||</transition>',
      'Nothing <font:uniform>Uniform <font:alt>Alt  </font> Uniform',
      'Let me insert a <newline>line break here.',
      "Hello <selector:@e[limit=5]>, I'm <selector:@s>!",
      'You have won <score:rymiel:gamesWon/> games!',
      "Your health is <nbt:entity:'@s':Health/>",
      'Happy <pride>pride month</pride>!',
      'Look at my <sprite:blocks:block/stone>!',
      'This item costs 10 x <sprite:"minecraft:items":item/porkchop>.',
      'My favorite dev is <head:1f085b2d-9548-4159-a8c7-f3ccdf0c2054>.',
      'Thanks <head:Strokkur24:false> for the docs!',
    ];
    for (const sample of samples) {
      const parsed = parseMiniMessage(sample);
      const actionable = parsed.diagnostics.filter((diagnostic) => diagnostic.severity !== 'info');
      expect(actionable, sample).toEqual([]);
      expect(() => renderParsed(parsed)).not.toThrow();
    }
  });
});

describe('MiniMessage renderer', () => {
  it('applies outer color again after a nested color closes', () => {
    const result = renderMiniMessage('<red>A<blue>B</blue>C</red>');
    expect(result.runs[0].style.color).toBe('#FF5555');
    expect(result.runs[1].style.color).toBe('#5555FF');
    expect(result.runs[2].style.color).toBe('#FF5555');
  });

  it('reset clears style and outer tags restore state afterwards', () => {
    const result = renderMiniMessage(
      '<red><bold>A<reset>B</bold>C<gradient:#FF0000:#0000FF>D<reset>E</gradient>F</red>G',
    );
    expect(styleAt(result, 0)?.color).toBe('#FF5555');
    expect(styleAt(result, 0)?.bold).toBe(true);
    for (const index of [1, 2, 4, 5, 6]) {
      expect(styleAt(result, index)?.color, `index ${index}`).toBe('#FFFFFF');
      expect(styleAt(result, index)?.bold, `index ${index}`).toBe(false);
    }
    // D is rendered by the gradient that opened after the first reset.
    expect(styleAt(result, 3)?.color).toBe('#800080');
    expect(result.plainText).toBe('ABCDEFG');
    // <reset> ended the open tags, so closing them afterwards is unmatched.
    expect(parseMiniMessage('<red>A<reset>B</red>').diagnostics[0].code).toBe('unmatched_closing_tag');
  });

  it('flattens gradients across characters and supports phase', () => {
    const result = renderMiniMessage('<gradient:#FF0000:#0000FF>ABCDE</gradient>');
    expect(result.runs.map((run) => run.text)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(styleAt(result, 0)?.color).toBe('#FF0000');
    expect(styleAt(result, 4)?.color).toBe('#0000FF');
    expect(styleAt(result, 2)?.color).toBe('#800080');
    const shifted = renderMiniMessage('<gradient:#FF0000:#0000FF:1>ABCDE</gradient>');
    expect(styleAt(shifted, 2)?.color).toBe('#0000FF');
    const clamped = renderMiniMessage('<gradient:#FF0000:#0000FF:-1>ABCDE</gradient>');
    expect(styleAt(clamped, 1)?.color).toBe('#FF0000');
  });

  it('supports gradient inside formatting, block placeholders and explicit nested colors', () => {
    const result = renderMiniMessage('<gradient:red:blue>AB<bold>CD</bold><green>E</green><key:key.jump>F</key></gradient>');
    expect(result.plainText).toBe('ABCDE空格F');
    const d = styleAt(result, 3);
    expect(d?.bold).toBe(true);
    expect(d?.color).toBe('#B6559E');
    expect(styleAt(result, 4)?.color).toBe('#55FF55');
    expect(styleAt(result, 5)?.placeholder).toBe('key');
    expect(styleAt(result, 6)?.placeholder).toBe('key');
    expect(styleAt(result, 7)?.color).not.toBe('#55FF55');
  });

  it('keeps child styles and applies inherited click/hover to all runs', () => {
    const result = renderMiniMessage(
      "<click:run_command:'/spawn'><hover:show_text:'<yellow>Tip</yellow><newline>Line 2'><bold>Go </bold><italic>now</italic></hover></click>",
    );
    expect(result.runs.map((run) => run.text)).toEqual(['Go ', 'now']);
    for (const run of result.runs) {
      expect(run.style.click).toEqual({ action: 'run_command', value: '/spawn' });
      expect(run.style.hover?.action).toBe('show_text');
      if (run.style.hover?.action === 'show_text') {
        expect(renderMiniMessage(run.style.hover.text).plainText).toBe('Tip\nLine 2');
      }
    }
    expect(result.runs[0].style.bold).toBe(true);
    expect(result.runs[1].style.italic).toBe(true);
  });

  it('renders a constant transition color selected by phase', () => {
    const result = renderMiniMessage('<transition:red:blue:0>ABCD</transition>');
    expect(new Set(result.runs.map((run) => run.style.color)).size).toBe(1);
    expect(result.runs[0].style.color).toBe('#AA55AA');
    const green = renderMiniMessage('<transition:red:blue:-1>ABCD</transition>');
    expect(green.runs[0].style.color).toBe('#FF5555');
  });

  it('renders rainbow directions and phase', () => {
    const forward = renderMiniMessage('<rainbow>ABCDE</rainbow>');
    const reverse = renderMiniMessage('<rainbow:!>ABCDE</rainbow>');
    expect(forward.runs.map((run) => run.text)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(forward.runs[0].style.color).not.toBe(forward.runs[4].style.color);
    expect(forward.runs[0].style.color).not.toBe(reverse.runs[0].style.color);
    const shifted = renderMiniMessage('<rainbow:0.5>ABCDE</rainbow>');
    expect(shifted.runs[0].style.color).not.toBe(forward.runs[0].style.color);
  });

  it('renders placeholder tags and translations', () => {
    const result = renderMiniMessage(
      "<lang:block.minecraft.diamond_block> <lang:commands.drop.success.single:'3':'钻石'> <lang_or:my.unknown.key:'回退内容'> <selector:@e[limit=5]> <score:Steve:points> <sprite:blocks:block/stone> <head:Steve> <font:uniform>Font</font>",
    );
    expect(result.plainText).toBe(
      '钻石块 已将 3 个 钻石 加入物品栏 回退内容 @e[limit=5] Steve · points blocks:block/stone Steve Font',
    );
    const kinds = new Set(result.runs.map((run) => run.style.placeholder).filter(Boolean));
    expect(kinds).toEqual(new Set(['lang', 'selector', 'score', 'sprite', 'head']));
    expect(result.runs.find((run) => run.text === 'Font')?.style.font).toBe('uniform');
  });

  it('supports shadow colors, alpha and disabling', () => {
    const result = renderMiniMessage('<shadow:#FF0000:0.5>A<shadow:#00FF0080>B</shadow><!shadow>C</shadow>D');
    expect(result.runs.find((run) => run.text === 'A')?.style.shadow).toBe('rgba(255, 0, 0, 0.500)');
    expect(result.runs.find((run) => run.text === 'B')?.style.shadow).toBe('rgba(0, 255, 0, 0.502)');
    expect(result.runs.find((run) => run.text === 'C')?.style.shadow).toBeNull();
    // D is still inside the outer red shadow after the inner <!shadow> closes.
    expect(styleAt(result, 3)?.shadow).toBe('rgba(255, 0, 0, 0.500)');
  });

  it('treats a colourless gradient as rainbow and clamps out-of-range phases', () => {
    const parsed = parseMiniMessage('<gradient>rainbow</gradient>');
    expect(parsed.diagnostics).toHaveLength(0);
    const rainbow = renderParsed(parsed);
    expect(new Set(rainbow.runs.map((run) => run.style.color)).size).toBeGreaterThan(2);

    const clamped = parseMiniMessage('<gradient:#FF0000:#0000FF:3>abcde</gradient>');
    expect(clamped.diagnostics).toHaveLength(1);
    expect(clamped.diagnostics[0]).toMatchObject({ severity: 'info', code: 'phase_clamped' });
    expect(styleAt(renderParsed(clamped), 0)?.color).toBe('#800080');
  });

  it('parses show_item and quoted show_entity hover values', () => {
    const item = parseMiniMessage(
      "<hover:show_item:diamond_sword:2:enchantments:'{sharpness:3}'>Sword</hover>",
    );
    const itemNode = item.root.children[0];
    expect(item.diagnostics).toHaveLength(0);
    expect(itemNode.type === 'element' && itemNode.payload.kind === 'hover' && itemNode.payload.event).toEqual({
      action: 'show_item',
      itemType: 'diamond_sword',
      count: 2,
      extras: 'enchantments:{sharpness:3}',
    });

    const entity = parseMiniMessage(
      "<hover:show_entity:'minecraft:zombie':'123e4567-e89b-12d3-a456-426614174000':'Zed'>Zombie</hover>",
    );
    const entityNode = entity.root.children[0];
    expect(entity.diagnostics).toHaveLength(0);
    expect(entityNode.type === 'element' && entityNode.payload.kind === 'hover' && entityNode.payload.event).toEqual({
      action: 'show_entity',
      entityType: 'minecraft:zombie',
      uuid: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Zed',
    });
  });

  it('renders rich lang arguments as visible text and preserves insert/newline semantics', () => {
    const lang = renderMiniMessage(
      "<lang:commands.drop.success.single:'<red>3</red>':'<blue>钻石</blue>'>",
    );
    expect(lang.plainText).toBe('已将 3 个 钻石 加入物品栏');

    const result = renderMiniMessage('<insert:/spawn>Shift + 点击</insert><newline><key:key.inventory>');
    expect(result.plainText).toBe('Shift + 点击\nE');
    expect(result.runs.map((run) => run.text).join('')).toBe('Shift + 点击\nE');
    const insertRun = result.runs.find((run) => run.text.length > 1);
    expect(insertRun?.style.insertion).toBe('/spawn');
    expect(result.runs.find((run) => run.style.placeholder === 'key')?.text).toBe('E');
  });

  it('uses pride flags inside the gradient renderer', () => {
    const result = renderMiniMessage('<pride:trans>Pride</pride>');
    const colors = result.runs.map((run) => run.style.color);
    expect(colors).toContain('#5BCEFA');
    expect(new Set(colors).size).toBeGreaterThan(1);
    expect(errors('<pride:not-a-real-flag>x</pride>')).toHaveLength(0);
    expect(parseMiniMessage('<pride:not-a-real-flag>x</pride>').diagnostics[0].code).toBe('unknown_pride_flag');
  });

  it('every bundled example parses without actionable diagnostics', () => {
    for (const example of MESSAGE_EXAMPLES) {
      const parsed = parseMiniMessage(example.content);
      const actionable = parsed.diagnostics.filter((diag) => diag.severity !== 'info');
      expect(actionable, `${example.name}: ${actionable.map((diag) => diag.message).join(' / ')}`).toEqual([]);
      expect(renderParsed(parsed).plainText.length).toBeGreaterThan(20);
    }
  });

  it('keeps legacy flag tags out of editor guides and bundled templates', () => {
    expect(TAG_DOCS.some((doc) => doc.id === 'pride')).toBe(false);
    expect(MESSAGE_EXAMPLES.every((example) => !/<pride\b/i.test(example.content))).toBe(true);
    expect(MESSAGE_EXAMPLES.every((example) => !/pride/i.test(example.description))).toBe(true);
  });
});

describe('component JSON export', () => {
  it('exports flattened styled runs with modern hover contents', () => {
    const result = renderMiniMessage("<hover:show_text:'<yellow>Hi</yellow>'><bold>Hello</bold></hover> <click:open_url:'https://example.com'>go</click>");
    const json = JSON.parse(componentJsonToString(result));
    expect(json.extra).toHaveLength(3);
    expect(json.extra[0]).toMatchObject({ text: 'Hello', bold: true, color: '#ffffff' });
    expect(json.extra[0].hoverEvent.action).toBe('show_text');
    expect(json.extra[0].hoverEvent.contents.extra[0]).toMatchObject({ text: 'Hi', color: '#ffff55' });
    expect(json.extra[1].text).toBe(' ');
    expect(json.extra[2]).toMatchObject({
      text: 'go',
      clickEvent: { action: 'open_url', value: 'https://example.com' },
      color: '#ffffff',
    });
  });

  it('exports show_item hover data as modern component JSON', () => {
    const result = renderMiniMessage(
      "<hover:show_item:diamond_sword:2:enchantments:'{sharpness:3}'>Sword</hover>",
    );
    const json = JSON.parse(componentJsonToString(result));
    expect(json.extra[0].text).toBe('Sword');
    expect(json.extra[0].hoverEvent).toEqual({
      action: 'show_item',
      contents: { id: 'minecraft:diamond_sword', count: 2 },
    });
  });
});
