# MiniMessage Studio

> [!IMPORTANT]
> **AI 编写说明**：本项目由 AI 编程助手（DeepSeek Harness 的 `deepseek-flash` 模型）根据用户需求编写并迭代。除另有说明外，源代码、测试、示例、文档、发布脚本与工作流均由 AI 生成。使用或二次分发前，请按实际需求自行审查与测试。

一款为 Minecraft 的 **[MiniMessage](https://docs.papermc.io/adventure/minimessage/format/)** 格式打造的可视化文本编辑器：左边写标签，右边即时看到类似游戏内聊天栏的效果。纯前端、可离线运行，并内置语法检查、标签补全、素材库与导出能力。

**在线体验**：[MiniMessage Studio on GitHub Pages](https://orangebomb123.github.io/minimessage-studio/) · **GitHub 仓库**：[OrangeBomb123/minimessage-studio](https://github.com/OrangeBomb123/minimessage-studio)

![MiniMessage Studio 界面](docs/screenshot.png)

## 立即使用

- **在线使用**：打开 [MiniMessage Studio](https://orangebomb123.github.io/minimessage-studio/)。页面由 GitHub Pages 托管，每次推送到 `main` 都会自动重新构建发布。
- **推荐**：双击 [`start-editor.bat`](start-editor.bat)。如果已有构建产物，会直接用默认浏览器打开；没有时会先自动安装依赖并构建。
- 也可以直接双击打开 [`dist/index.html`](dist/index.html)。它是一个**单文件离线应用**：脚本、样式和字体都已内联，不需要服务器，也不需要联网。
- 首次打开会载入一个欢迎示例；之后每次编辑和标题都会自动保存在浏览器本地（`localStorage`）。

> 建议使用较新的 Chrome / Edge / Firefox / Safari。窄屏下编辑器与预览会改为上下排列，侧栏会变成抽屉，撤销/重做按钮会移动到编辑器工具栏。

## 功能一览

- **实时预览**
  - 游戏内场景外观：原创像素夜景、聊天气泡、快捷栏与生命值 HUD。
  - 纯净画布外观：适合专注检查文字排版。
  - 沉浸预览：一键展开为全屏预览，`Esc` 退出。
  - 支持 `hover` 自定义提示框、点击交互演示、Shift + 点击插入文本。
- **编辑器**
  - 基于 CodeMirror 6，支持撤销/重做、自绘选区、拖放选区（`Alt` + 拖动）、自动换行与行号。
  - 彩色 MiniMessage 语法高亮，未识别标签会以波浪线标出。
  - 输入 `<` 或 `</` 自动弹出补全；选择补全项后会插入成对标签，并可用 `Tab` 在颜色、参数和正文占位符之间跳转。
  - 工具栏一键包裹/取消样式；选区为空时会插入带选中占位符的示例。
- **素材库**
  - 25 个标准标签的快捷入口：文字样式、渐变/彩虹/过渡/骄傲旗帜、交互事件与数据标签。
  - 16 个 Minecraft 命名色色板与中文色名（素材库共 41 个快捷项）；直接点击即可为选区上色。
  - 支持搜索标签名、标题、说明与颜色。
- **诊断与结构**
  - 实时列出错误、警告与提示；点击任意一条可选中并定位到编辑器中的对应位置。
  - “标签结构”页以树形层级展示嵌套关系，并标记自动闭合的标签。
- **示例模板**
  - 欢迎使用、服务器公告、物品展示、彩虹派对、交互菜单，共 5 个可直接修改的完整示例。
- **文件与导出**
  - 下载 UTF-8 `.txt` 源文件、下载组件 `.json`、导入 `.txt` / `.mm` 文件。
  - 复制 MiniMessage 源文本、纯文本或组件 JSON。
  - Ctrl+S 立即保存并提示。
- **语法速查**
  - 内置完整的中文速查手册：16 种命名色、参数规则、转义、交互与数据标签。点击色块可复制对应标签。

## 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Ctrl` + `Space` | 在光标处唤起标签补全 |
| `Tab` / `Shift` + `Tab` | 在补全片段的不同占位符之间移动 |
| `Enter` | 接受当前补全项 |
| `Ctrl` + `Z` / `Ctrl` + `Shift` + `Z` | 撤销 / 重做 |
| `Ctrl` + `S` | 立即保存草稿到本机 |
| `Esc` | 关闭补全、弹层、对话框或退出沉浸预览 |

> macOS 上请把撤销/重做/保存的 `Ctrl` 换为 `Cmd`。补全同时支持 `Ctrl + Space` 与 `Cmd + Space`；如果 `Cmd + Space` 被系统的 Spotlight 占用，请使用 `Ctrl + Space`。

## 支持的 MiniMessage 语法

解析器按 Adventure 默认的**宽松（lenient）模式**实现：标签名不区分大小写，未闭合的标签在输入末尾自动闭合；`<reset>` 会立即结束之前所有未闭合的标签。它不是一个严格的语法验证器。

| 类别 | 支持的标签 |
| --- | --- |
| 颜色 | 16 个命名色（`black` … `white`，含 `grey` / `dark_grey` 拼写）、`<#RRGGBB>`、`<color:…>` / `<colour>` / `<c>` |
| 文字样式 | `<bold>` / `<b>`、`<italic>` / `<em>` / `<i>`、`<underlined>` / `<u>`、`<strikethrough>` / `<st>`、`<obfuscated>` / `<obf>`；支持 `:false` 与取反写法（如 `<!bold>`）；`<reset>` |
| 动态颜色 | `<gradient>`、`<rainbow>`、`<transition>`、`<pride>`；`<shadow>` 与 `<!shadow>` |
| 点击事件 | `<click:…>`：`open_url`、`open_file`、`run_command`、`suggest_command`、`change_page`、`copy_to_clipboard`、`custom` |
| 悬停事件 | `<hover:show_text:'…'>`、`<hover:show_item:…>`、`<hover:show_entity:…>` |
| 交互 | `<insert:…>` |
| 数据与占位 | `<newline>` / `<br>`、`<key:…>`、`<lang:…>` / `<tr>` / `<translate>`、`<lang_or:…>`、`<selector:…>` / `<sel>`、`<score:…>`、`<nbt:…>` / `<data>`、`<sprite:…>`、`<head:…>`、`<font:…>` |

补充说明：

- 参数以冒号 `:` 分隔。含空格、冒号或尖括号的参数可用成对的单引号或双引号包住；引号内用 `\'`、`\"` 和 `\\` 转义。
- 普通文本中用 `\<` 显示字面量 `<`，用 `\\` 显示反斜杠。
- `<gradient>` / `<transition>` 的最后一个纯数字参数会被当作 `phase`（-1 到 1）。超范围时会给出提示并按边界处理。
- `<rainbow:!0.5>` 中 `!` 表示反向，后面的数字是 phase。
- `<gradient>` 不写颜色时，预览按彩虹色处理（官方文档也展示了无参数写法）。
- 支持的骄傲旗帜：`pride`、`progress`、`trans`、`bi`、`pan`、`nb`、`lesbian`、`ace`、`agender`、`demisexual`、`genderqueer`、`genderfluid`、`intersex`、`aro`、`baker`、`philly`、`queer`、`gay`、`bigender`、`demigender`、`femboy`。

更详细的说明与示例可打开应用左下角的“语法速查”，或直接阅读 [Adventure 官方格式文档](https://docs.papermc.io/adventure/minimessage/format/)。

## 预览与导出的边界

这是一个浏览器内的前端预览工具，不是服务端 Adventure 运行时：

- **颜色**：渐变、彩虹、过渡和骄傲旗帜会按字符展开为精确的十六进制颜色；`phase` 使用近似偏移。`gradient` 内部再写显式颜色标签时，子颜色会覆盖渐变。
- **服务端解析标签**：`selector`、`score`、`nbt`、`sprite`、`head` 等需要服务器或资源包才能解析的内容，预览会显示易读的占位文本/像素头像，并在下方诊断/结构树中照常参与解析。
- **本地化**：内置少量常用中文翻译（如 `block.minecraft.diamond_block` → 钻石块），其余 `<lang>` 键会显示键名本身；`lang_or` 使用回退文本。
- **混淆文字**：用轻微透明度/字距闪烁示意，不会替换成随机字符；在减少动态效果的系统设置下会自动停用。
- **字体**：`uniform` 用等宽字体示意；`alt` 和自定义字体回退为默认像素字体。
- **点击动作**：为保证安全，`open_url` 仅允许 `http:`、`https:`、`mailto:`；`run_command` 只显示模拟提示，**不会执行任何命令**；`copy_to_clipboard` 与 `shift + 点击 insert` 会写入剪贴板；`suggest_command` 会把命令复制到剪贴板便于手动粘贴。
- **组件 JSON**：导出的是**展开后的预览等价组件**（每个样式片段一个 `text` 组件，动态颜色已经展开为逐片段十六进制色）。`show_item` 的附魔等额外提示只在预览中保留，导出时仅包含物品 ID 与数量；`show_entity` 会导出类型、UUID 与可选名称。需要服务器端精确组件时，请以游戏内 `/tellraw` 或 Adventure 实际序列化结果为准。

## 本地草稿与隐私

- 源文本和标题保存在浏览器的 `localStorage`（键名 `minimessage-studio:workspace:v1`）。应用不会向任何服务器上传或请求你的内容。
- 所有字体、图标与脚本都随构建产物内联；页面加载不需要外部 CDN。
- 清除浏览器站点数据或使用隐私模式会失去本地草稿；重要内容请及时导出 `.txt` 或 `.json`。
- 如果浏览器禁用了本地存储（部分 `file://` 策略或隐私设置），标题旁的保存状态会显示“保存失败”，此时仍可正常编辑和导出。

## 开发

需要 Node.js 18+（已在 Node.js 22 上验证）。

```bash
npm install
npm run dev      # 本地开发，默认 http://127.0.0.1:5173
npm run build    # 类型检查并生成单文件 dist/index.html
npm run preview  # 预览构建产物
npm test         # 运行解析/渲染/导出的单元测试
```

### 浏览器回归检查（可选）

仓库内附带 4 组 Playwright 检查脚本；它们通过 `playwright-core` 启动本机已安装的 Chromium 系浏览器，不会下载浏览器：

```bash
npm run dev                  # 先在另一个终端保持运行
npm run check:browser        # 依次跑桌面交互、响应式/移动端、全部模板与功能检查
# 也可以单独运行：
npm run check:ui
npm run check:responsive
npm run check:features
npm run check:offline      # 无需开发服务器，直接检查 dist/index.html
```

- 如果 Chrome / Edge 不在常见位置，请设置环境变量 `CHROME_PATH`。
- 默认访问 `http://127.0.0.1:5173`，可通过 `APP_URL` 覆盖。
- 检查截图会写入 `qa/`，该目录已被忽略，不属于发布内容。

## 项目结构

```text
src/
├─ App.tsx                    应用状态、自动保存、导入导出、隐藏文件输入
├─ main.tsx                   入口与本地字体加载
├─ styles.css                 设计令牌、布局、预览、响应式与动效
├─ components/
│  ├─ Header.tsx              标题、撤销/重做、模板/导出菜单
│  ├─ Sidebar.tsx             搜索、分类、色板与标签素材
│  ├─ EditorPanel.tsx         编辑器面板与格式工具栏
│  ├─ CodeEditor.tsx          CodeMirror 封装、语法高亮、补全与快捷键
│  ├─ PreviewPanel.tsx        游戏内场景/画布、诊断、结构树、提示框
│  ├─ MessageRuns.tsx         扁平样式片段的 React 渲染
│  ├─ PixelArt.tsx            像素头像、物品与生命值 SVG
│  ├─ HelpModal.tsx           语法速查
│  └─ ConfirmDialog.tsx       新建文稿确认框
└─ lib/
   ├─ parser.ts               词法分析、AST、宽松模式与诊断
   ├─ tag-meta.ts             标签分类、别名、翻译与占位元数据
   ├─ colors.ts               命名色、渐变、彩虹、旗帜与阴影
   ├─ render.ts               将 AST 扁平化为带样式的文本片段
   ├─ completion.ts           CodeMirror 标签/颜色补全
   ├─ catalog.ts              标签文档、帮助内容与素材分类
   ├─ examples.ts             5 个示例模板
   ├─ export.ts               预览等价文本组件 JSON
   └─ __tests__/parser.test.ts
scripts/                      Playwright 回归检查与截图工具
dist/index.html               可直接打开的单文件构建产物
```

## 技术栈

- **React 19 + TypeScript + Vite 6**
- **CodeMirror 6**：`@codemirror/view`、`@codemirror/state`、`@codemirror/commands`、`@codemirror/autocomplete`
- **lucide-react** 图标
- 本地打包字体：Space Grotesk、JetBrains Mono、Pixelify Sans（均为 SIL OFL 1.1）
- **Vitest** 单元测试、**playwright-core** 浏览器检查
- **vite-plugin-singlefile** 生成离线单 HTML

## 部署到 GitHub Pages

- 仓库已启用 GitHub Pages 的 **GitHub Actions** 发布方式（Settings → Pages → Source: GitHub Actions）。
- 工作流 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 在推送到 `main` 或手动派发时执行：`npm ci` → `npm test` → `npm run build` → 上传 `dist` → `actions/deploy-pages`。
- 站点地址：[https://orangebomb123.github.io/minimessage-studio/](https://orangebomb123.github.io/minimessage-studio/)。构建使用相对路径并内联全部资源，因此可直接在子路径 `/minimessage-studio/` 下运行。

## 许可与致谢

本项目为独立实现，与 PaperMC / Kyori Adventure 官方无隶属关系。MiniMessage 语法与部分文档描述参考 [Adventure 官方格式文档](https://docs.papermc.io/adventure/minimessage/format/)。字体与图标遵循各自的开源许可。

本项目由 AI 编程助手编写，详见顶部的 **AI 编写说明**。
