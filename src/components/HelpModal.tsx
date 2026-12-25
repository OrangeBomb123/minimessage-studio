import { Bot, BookOpenText, CornerDownRight, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, type MouseEvent } from 'react';
import {
  DOC_BY_ID,
  HELP_SECTIONS,
  HELP_TIPS,
  TAG_DOCS,
} from '../lib/catalog';
import { MINECRAFT_COLORS } from '../lib/colors';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  copyText: (text: string, successMessage: string) => void;
}

const NAV_ITEMS = [
  { id: 'overview', title: '开始之前', subtitle: '三条规则，快速上手' },
  ...HELP_SECTIONS.map((section) => ({
    id: section.id,
    title: section.title,
    subtitle: section.subtitle,
  })),
];

function scrollToSection(id: string) {
  const element = document.getElementById(`help-${id}`);
  if (!element) return;
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function HelpModal({ open, onClose, copyText }: HelpModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null || element === document.activeElement);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={handleBackdrop}>
      <div
        ref={dialogRef}
        className="help-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
      >
        <header className="help-header">
          <div className="help-heading">
            <span className="help-mark" aria-hidden="true">
              <BookOpenText size={21} />
            </span>
            <div>
              <span className="eyebrow">CHEAT SHEET</span>
              <h2 id="help-title">MiniMessage 语法速查</h2>
              <p>写给 Minecraft 创作者的标签手册，所有示例都可以直接粘贴回编辑器。</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn help-close"
            onClick={onClose}
            aria-label="关闭语法速查"
            title="关闭 (Esc)"
          >
            <X size={18} />
          </button>
        </header>

        <div className="help-layout">
          <nav className="help-nav" aria-label="速查目录">
            <span className="help-nav-label">目录</span>
            {NAV_ITEMS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="help-nav-item"
                onClick={() => scrollToSection(item.id)}
              >
                <span className="help-nav-index">{String(index).padStart(2, '0')}</span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </span>
              </button>
            ))}
            <div className="help-nav-meta">
              <Sparkles size={13} />
              <span>{TAG_DOCS.length} 个标准标签 · 16 种命名色</span>
            </div>
          </nav>

          <div className="help-content">
            <section id="help-overview" className="help-section help-overview">
              <div className="help-section-eyebrow">START HERE</div>
              <h3>开始之前</h3>
              <p className="help-lead">
                MiniMessage 用尖括号标签描述颜色、样式与交互。下面三条规则可以解释绝大多数写法。
              </p>
              <div className="help-tip-grid">
                {HELP_TIPS.map((tip, index) => (
                  <article key={tip.title} className="help-tip">
                    <span className="help-tip-number">{String(index + 1).padStart(2, '0')}</span>
                    <h4>{tip.title}</h4>
                    <p>{tip.text}</p>
                  </article>
                ))}
              </div>
              <div className="help-mini-example">
                <div className="help-example-bar">
                  <span className="code-dots" aria-hidden="true"><i /><i /><i /></span>
                  <span>30 秒示例</span>
                </div>
                <pre>
                  <code>{`<gradient:#7CF7C4:#62A8FF><bold>你好，MiniMessage</bold></gradient>`}</code>
                </pre>
                <button type="button" className="help-jump" onClick={() => scrollToSection('colors')}>
                  继续看颜色与渐变
                  <CornerDownRight size={13} />
                </button>
              </div>
            </section>

            {HELP_SECTIONS.map((section) => (
              <section
                key={section.id}
                id={`help-${section.id}`}
                className="help-section"
                aria-labelledby={`help-heading-${section.id}`}
              >
                <div className="help-section-eyebrow">{section.subtitle.toUpperCase()}</div>
                <h3 id={`help-heading-${section.id}`}>{section.title}</h3>

                {section.id === 'colors' && (
                  <div className="help-color-palette">
                    {MINECRAFT_COLORS.map((color) => (
                      <button
                        key={color.name}
                        type="button"
                        className="help-color-tile"
                        title={`复制 <${color.name}>`}
                        onClick={() => copyText(`<${color.name}>`, `已复制颜色标签 <${color.name}>`)}
                      >
                        <span className="help-color-dot" style={{ backgroundColor: color.hex }} />
                        <span>
                          <strong>{color.label}</strong>
                          <code>&lt;{color.name}&gt;</code>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="help-doc-list">
                  {section.docs.map((id) => {
                    const doc = DOC_BY_ID.get(id);
                    if (!doc) return null;
                    return (
                      <article key={doc.id} className={`help-doc cat-${doc.category}`}>
                        <div className="help-doc-head">
                          <div className="help-doc-title">
                            <span className="help-doc-dot" aria-hidden="true" />
                            <h4>{doc.title}</h4>
                          </div>
                          <span className="help-doc-tags">
                            <code>&lt;{doc.id}&gt;</code>
                            {doc.aliases.map((alias) => (
                              <code key={alias}>&lt;{alias}&gt;</code>
                            ))}
                          </span>
                        </div>
                        <p>{doc.description}</p>
                        <pre>
                          <code>{doc.example ?? doc.sample}</code>
                        </pre>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}

            <footer className="help-footer">
              <Sparkles size={14} aria-hidden="true" />
              <div className="help-footer-copy">
                <p>
                  预览基于 Adventure 默认宽松模式实现；服务器、代理与资源包可能限制部分标签。
                  在正式上线前，请在目标环境中确认最终效果。
                </p>
                <p className="help-ai-note">
                  <Bot size={13} aria-hidden="true" />
                  <span>
                    <strong>AI 编写说明：</strong>
                    本项目由 AI 编程助手（DeepSeek Harness 的 deepseek-flash 模型）编写与迭代；
                    在正式使用前，请按你的场景审查与测试。
                  </span>
                </p>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
