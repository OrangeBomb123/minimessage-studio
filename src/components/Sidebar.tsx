import {
  ArrowUpRight,
  Bot,
  BookOpenText,
  Bold,
  Braces,
  HardDrive,
  MousePointerClick,
  Palette,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState, type ComponentType } from 'react';
import {
  COMMON_DOCS,
  SIDEBAR_CATEGORIES,
  TAG_DOCS,
  type DocCategory,
  type SidebarCategory,
  type TagDoc,
} from '../lib/catalog';
import { MINECRAFT_COLORS, type MinecraftColor } from '../lib/colors';

interface SidebarProps {
  onInsertDoc: (doc: TagDoc) => void;
  onInsertColor: (name: string, hex: string, label: string) => void;
  onOpenHelp: () => void;
  mobileOpen?: boolean;
}

const CATEGORY_ICON: Record<DocCategory, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  style: Bold,
  color: Palette,
  effect: Sparkles,
  event: MousePointerClick,
  data: Braces,
};

const CATEGORY_TITLE: Record<SidebarCategory, string> = {
  common: '常用标签',
  color: '颜色标签',
  style: '文字样式',
  effect: '动态效果',
  event: '交互事件',
  data: '数据与占位',
};

function matchesDoc(doc: TagDoc, query: string): boolean {
  const haystack = [
    doc.id,
    ...doc.aliases,
    doc.title,
    doc.summary,
    doc.description,
    doc.sample,
  ]
    .join(' ')
    .toLowerCase();
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

function matchesColor(color: MinecraftColor, query: string): boolean {
  const haystack = `${color.name} ${color.label} ${color.hex}`.toLowerCase();
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

export function Sidebar({ onInsertDoc, onInsertColor, onOpenHelp, mobileOpen = false }: SidebarProps) {
  const [category, setCategory] = useState<SidebarCategory>('common');
  const [query, setQuery] = useState('');
  const trimmedQuery = query.trim().toLowerCase();
  const searching = trimmedQuery.length > 0;

  const docResults = useMemo(() => {
    if (searching) return TAG_DOCS.filter((doc) => matchesDoc(doc, trimmedQuery));
    if (category === 'color') return TAG_DOCS.filter((doc) => doc.category === 'color');
    if (category === 'common') return COMMON_DOCS;
    return TAG_DOCS.filter((doc) => doc.category === category);
  }, [category, searching, trimmedQuery]);

  const colorResults = useMemo(() => {
    if (searching) return MINECRAFT_COLORS.filter((color) => matchesColor(color, trimmedQuery));
    if (category === 'color') return MINECRAFT_COLORS;
    return [];
  }, [category, searching, trimmedQuery]);

  const totalResults = docResults.length + colorResults.length;

  const handleCategory = (next: SidebarCategory) => {
    setCategory(next);
    if (query) setQuery('');
  };

  return (
    <aside className={`panel sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="素材库">
      <header className="sidebar-head">
        <div className="sidebar-title-row">
          <div>
            <span className="eyebrow">TOOLBOX</span>
            <h2>
              素材库
              <span className="title-count">{TAG_DOCS.length + MINECRAFT_COLORS.length}</span>
            </h2>
          </div>
        </div>
        <div className="search-field">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标签或颜色…"
            aria-label="搜索标签或颜色"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery('')}
              aria-label="清空搜索"
              title="清空搜索"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </header>

      <div className="category-tabs" role="tablist" aria-label="素材分类">
        {SIDEBAR_CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={!searching && category === item.id}
            className={`category-tab${!searching && category === item.id ? ' is-active' : ''}`}
            onClick={() => handleCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="sidebar-scroll">
        {searching && (
          <div className="search-summary">
            <span>
              “{query.trim()}” 的搜索结果
            </span>
            <span className="result-count">{totalResults}</span>
          </div>
        )}

        {colorResults.length > 0 && (
          <section className="sidebar-section" aria-label={searching ? '匹配的颜色' : 'Minecraft 颜色'}>
            <div className="section-label">
              <span>{searching ? '颜色' : 'Minecraft 颜色'}</span>
              <span className="section-rule" />
            </div>
            <div className="color-grid">
              {colorResults.map((color) => (
                <button
                  key={color.name}
                  type="button"
                  className="color-swatch"
                  onClick={() => onInsertColor(color.name, color.hex, color.label)}
                  title={`<${color.name}>${color.label}文字</${color.name}> · ${color.hex}`}
                  aria-label={`插入${color.label} ${color.name} ${color.hex}`}
                >
                  <span
                    className="swatch-chip"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  />
                  <span className="swatch-copy">
                    <span className="swatch-label">{color.label}</span>
                    <span className="swatch-code">{color.name}</span>
                  </span>
                </button>
              ))}
            </div>
            {!searching && (
              <p className="sidebar-tip">
                也可以直接输入 <code>&lt;#RRGGBB&gt;</code> 自定义颜色。
              </p>
            )}
          </section>
        )}

        {docResults.length > 0 && (
          <section className="sidebar-section" aria-label={searching ? '匹配的标签' : CATEGORY_TITLE[category]}>
            <div className="section-label">
              <span>
                {searching
                  ? '标签'
                  : category === 'color'
                    ? '更多写法'
                    : CATEGORY_TITLE[category]}
              </span>
              <span className="section-rule" />
            </div>
            <div className="snippet-list">
              {docResults.map((doc) => {
                const Icon = CATEGORY_ICON[doc.category];
                const primaryAlias = doc.aliases[0];
                return (
                  <button
                    key={doc.id}
                    type="button"
                    className={`snippet-card cat-${doc.category}`}
                    onClick={() => onInsertDoc(doc)}
                    title={`${doc.description}\n\n点击插入示例：${doc.sample}`}
                    aria-label={`插入${doc.title}标签`}
                  >
                    <span className="snippet-icon" aria-hidden="true">
                      <Icon size={15} strokeWidth={2.1} />
                    </span>
                    <span className="snippet-copy">
                      <span className="snippet-title">{doc.title}</span>
                      <code className="snippet-code">
                        &lt;{doc.id}&gt;{primaryAlias ? ` · ${primaryAlias}` : ''}
                      </code>
                    </span>
                    <Plus className="snippet-plus" size={14} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {searching && totalResults === 0 && (
          <div className="sidebar-empty">
            <div className="sidebar-empty-icon">
              <Search size={18} />
            </div>
            <strong>没有找到匹配项</strong>
            <p>试试“渐变”、“红色”或“hover”。</p>
            <button type="button" onClick={() => setQuery('')}>
              清空搜索
            </button>
          </div>
        )}
      </div>

      <footer className="sidebar-foot">
        <div className="local-note">
          <HardDrive size={12} aria-hidden="true" />
          草稿只保存在这台设备
        </div>
        <div
          className="ai-note"
          title="AI 编写说明：本项目由 AI 编程助手（DeepSeek Harness）编写；详情见 README 与语法速查"
        >
          <Bot size={12} aria-hidden="true" />
          <span>AI 编写 · DeepSeek Harness</span>
        </div>
        <button type="button" className="help-card" onClick={onOpenHelp}>
          <span className="help-card-icon" aria-hidden="true">
            <BookOpenText size={19} />
          </span>
          <span className="help-card-copy">
            <strong>语法速查</strong>
            <span>标签写法、转义与交互示例</span>
          </span>
          <ArrowUpRight className="help-card-arrow" size={16} aria-hidden="true" />
        </button>
      </footer>
    </aside>
  );
}
