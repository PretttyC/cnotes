---
outline: deep
---

# Markmap 示例

在任意 Markdown 页面里写一个语言为 `markmap` 的代码块，它就会渲染成可交互的思维导图。代码块内容是普通 Markdown：标题和列表项会变成节点，段落、引用和代码块则变成所属节点上的备注（点击节点旁的圆点查看）。

## 基础树形图

```markmap
---
title: testtitle
---
# cnotes
## VitePress
- Markdown 笔记
- 主题与导航
## Markmap
- Markdown 直接变思维导图
- 缩放、拖拽、折叠
```

## 卡片主题 + 双向布局

Markmap 的选项既可以写在全局配置里，也可以写在代码块内容自己的 frontmatter 里（后者覆盖全局同名选项）：

```markmap
---
markmap:
  theme: cards
  layout: two-sided
  colorDepth: 2
---
# 学习路线
## 前端
- HTML
- CSS
- JavaScript
  - Vue
## 后端
- Node.js
- 数据库
## 工具
- Git
- VitePress
```

`theme` 可选 `classic`、`cards`、`minimal`；`layout` 可选 `tree`、`two-sided`、`org-chart`。

上游 cards 主题按分支方向对齐多行文字（右侧分支左对齐、左侧分支右对齐）；本项目保留卡片样式与全部主题选项，同时把卡片内的换行文字统一居中。

## 全局默认选项

官网 Options 页面列出的所有 `frontmatter.markmap` 选项，都可以在 `docs/.vitepress/theme/components/markmap/markmap.yaml` 里统一设置一次，作为所有 `markmap` 代码块的默认值。写法与官网的 frontmatter 一致，选项同样放在 `markmap:` 下面：

```yaml
markmap:
  theme: cards
  layout: two-sided
  colorDepth: 2
  foldLevel: 2
```

单个代码块仍然可以用自己的 `markmap:` frontmatter 覆盖同名选项，未覆盖的选项继续使用全局值。例如全局设置了 `foldLevel: 2`，而某个代码块只指定 `layout: org-chart`，它仍会使用全局的折叠层级。

可设置的选项与官网一致：`theme`、`layout`、`colorScheme`、`color`、`colorDepth`、`wrapWidth`、`levelGap`、`siblingGap`、`foldLevel`、`duration`、`zoom`、`pan`、`minScale`、`maxScale`、`fitPadding`、`fitMaxScale`。完整说明见 [Markmap Options](https://markmap.js.org/docs/guide/options)。

同一个 YAML 文件里还有一个本项目自定义的 `size:` 段（不是官网选项），用来设置所有导图的默认显示尺寸，见下一节。

## 按代码块控制显示尺寸

默认尺寸来自 `docs/.vitepress/theme/components/markmap/markmap.yaml` 的 `size:` 段（当前为 `width: 100%`、`height: 400px`），构建时读取并应用到所有没有写 `height` / `width` 的代码块。可以在代码块开头的 `markmap` 后面写 `height` 和 `width`，只调整当前导图的显示区域：

````md
```markmap height=360 width=720
---
markmap:
  layout: two-sided
---
# 按需设置尺寸
## 左侧
## 右侧
```
````

数值可以带 CSS 单位 `px`、`%`、`vh`、`vw`、`rem`、`em`；不带单位时按 `px` 处理。`width` 最大不会超过正文可用宽度，因此可以放心写固定像素宽度，在窄屏上会自动收缩。代码块写了哪一项就以哪一项为准，没写的那一项沿用 `size:` 里的全局默认值；`size:` 里也没写时，才回退到 `markmap.css` 中的 `--markmap-height` / `--markmap-width`。宽高都按内容自适应：这里写的尺寸是上限，导图框只会和它一样大或比它小，不会比它大。展开的顶部工具栏是浮在画布上方的浮层，不占用导图框的高度。这些尺寸只控制文档里的显示区域，不改变 SVG、PNG 导出图的固有尺寸，独立 HTML 仍占满它自己的视口。

### 在页面上自由缩放

导图框的宽高默认都自适应内容（配置的尺寸是上限）；渲染后仍可直接调整当前导图框的大小：拖动**右边缘**调整宽度，拖动**下边缘**调整高度，拖动**右下角**同时调整宽高。拖动时会显示实时的 `宽 × 高` 像素读数，脑图也会随框体逐帧即时重新缩放并保持居中，无需等到松开；松开时再确保最终尺寸完全适应。窗口或正文宽度变化导致框体收缩时，也会自动重新适应。

手柄也可用键盘操作：聚焦后按 `↑`、`↓`、`←`、`→` 每次调整 `16px`，按住 `Shift` 则每次 `48px`；按 `Home` 恢复初始尺寸。调整过尺寸后，展开的顶部工具栏会出现 **Reset size**，点击它、按 `Home` 或双击任一手柄，都可以回到代码块配置的初始大小（宽高回到按内容自适应的结果）；工具栏隐藏时仍可直接用键盘、双击手柄或重新展开工具栏来复位。宽度始终不会超过正文可用宽度；默认最小为 `320 × 260px`，如果配置的初始尺寸更小，则以该初始尺寸为下限。

这些调整只影响当前页面的显示，不会修改 `markmap.yaml`、代码块信息或 Markdown 源码，也不会改变 SVG、PNG 导出的固有尺寸；刷新或重新进入页面后恢复配置的初始尺寸。

## 顶部工具栏与导出

每个导图都有独立的顶部工具栏，默认收起，只在导图框右上角显示 **工具栏** 按钮。点击该按钮或聚焦后按 `Enter` / `Space` 即可展开；展开后可通过工具栏最右侧的上箭头按钮收起，焦点会回到 **工具栏** 按钮。各导图的显隐互不影响，隐藏工具栏不会改变框体尺寸或丢弃当前预览设置；展开的工具栏是浮在画布上方的浮层，画布始终占满整块高度、不会因为展开或收起工具栏而改变尺寸或重新适应，右下角官方缩放/折叠工具条仍然可用。显隐状态不会保存到浏览器存储，刷新或重新进入页面后恢复默认收起。

手动调整导图框大小（拖动边缘或右下角手柄）或手动缩放导图时，顶部工具栏（含右上角的 **工具栏** 按钮）和右下角官方工具条会跟着放大或缩小：比例 =「导图框当前尺寸相对于初始尺寸的线性比例（宽高比的几何平均）」×「当前缩放相对于『适应画布』时的比例」，范围限制在 `0.6`–`2.2` 之间，展开的顶部工具栏最多放大到 `1.5` 倍；复位尺寸或重新适应画布后回到原始大小。窗口宽度变化引起的框体伸缩不算手动调整，初始尺寸随之更新，因此不会让工具栏变大或变小。

两条工具栏固定在导图框的角落，尺寸都偏小：**工具栏** 按钮在右上角（距顶 `6px`、距右 `10px`，高 `22px`），右下角官方缩放/折叠工具条在右下角（距底 `16px`、距右 `8px`，并按 `0.8` 缩小，约 `138 × 27px`），不会跟着导图内容移动。为了不让工具栏和导图之间留出大片空白，导图框的宽高默认都按内容自适应：宽度 = 导图内容宽度 + `fitPadding`（默认 `12px`，左右各一份）+ `2px` 边框，最小 `320px`；高度 = 导图内容高度 + `fitPadding`（上下各一份）+ 上方 `36px`（`6px` 内边距 + `22px` 按钮高度 + `8px` 间距）+ 下方 `51px`（`16px` 内边距 + `34px × 0.8` 工具条高度 + `8px` 间距）+ `2px` 边框，最小 `180px`；两者都不超过配置的尺寸，所以两条工具栏与导图内容始终只隔约 `20px`，左右也只留 `fitPadding`。展开分支、换主题或换布局让内容变大时，框体会跟着变大；内容高过配置的高度时框体停在配置高度，绘图区会自动避开两条工具栏占用的上下两条带，不会压到工具栏下面，宽度也会跟着收窄到实际绘制出来的内容宽度，不会留下一片横向空白。手动调整过尺寸（拖动手柄或键盘调整）后以手动尺寸为准，复位尺寸后回到自适应。

节点默认使用紧凑尺寸：字号 `13px`、行高 `17px`、节点内边距上下 `4px` 左右 `8px`、最小高度 `26px`（官方默认是 `16px` 字号、更大的内边距），对 `classic`、`cards`、`minimal` 三种主题都生效。配合全局 `fitMaxScale: 1`，导图比导图框小时保持原始节点大小、不会被放大撑满；此时导图框的宽高会跟着内容收缩，内容再小也不会在框里留出大片空白。

参考 Markmap 官网编辑器，工具栏提供常用的布局、主题、选项与导出入口：

- **Export**：可导出 `SVG image`、`PNG image`、`Interactive HTML` 和 `Markdown`。SVG 保留当前主题与配色；PNG 是当前导图的高分辨率位图；Interactive HTML 是内嵌运行时的单文件独立页面，可离线缩放、拖拽并使用右下角官方工具条；Markdown 包含合并后的有效 `markmap:` frontmatter 与完整正文，方便再次使用或粘贴回笔记。
- **Layout**：在 `Tree`、`Two-sided`、`Org chart` 之间即时切换，并自动适应画布。
- **Theme**：在 `Classic`、`Cards`、`Minimal` 之间即时切换；`Cards` 仍保留本项目的文字居中处理。
- **Options**：`Colors` 可选择跟随站点主题（`Follow this site`）、固定浅色/深色或跟随读者系统（`Follow the reader's system`）；`Wrap labels at` 设置标签换行宽度（px，留空即不限制）；`Fold from level` 设置从哪个层级开始折叠（留空即全部展开）；`Renderer` 可在 `SVG` 与 `Canvas` 之间切换。`All options` 链接到官网完整选项说明。

工具栏里的更改只作用于当前导图中，不会写回 `markmap.yaml` 或 Markdown 源码。需要长期保留时，请修改全局 `docs/.vitepress/theme/components/markmap/markmap.yaml` 或代码块自己的 `markmap:` frontmatter。导出文件会采用导出时的当前预览设置（`Renderer` 仅影响当前页面的显示后端，不写入导出文件）；刷新或重新进入页面后，导图恢复为 YAML 与代码块配置的默认状态。

## 组织架构图 + 备注与代码

包含代码块的备注需要在外层用四个反引号包住代码块：

````markmap
---
markmap:
  theme: classic
  layout: org-chart
---
# 发布流程
## 准备
- 冻结需求
- 打标签

  发布前先确定版本号，再执行：
  ```sh
  git tag v1.0.0
  ```
## 验证
- [x] 测试通过
- [ ] 更新 Changelog
## 发布
- 推送标签
- 部署站点

  **上线后**检查首页和 Markmap 示例页。
````

## 交互与外观

- 顶部工具栏默认收起，点击导图框右上角的 **工具栏** 展开；提供布局、主题、颜色、换行、折叠、渲染后端与导出，详见上文「顶部工具栏与导出」。
- 拖拽平移画布，滚轮或双指缩放；右下角工具条提供放大、缩小、适应画布、全部展开和折叠层级；两条工具栏默认尺寸偏小并贴近导图框的右上角与右下角，缩放或拖动调整导图框大小时会按比例跟着放大或缩小。
- 节点默认使用紧凑尺寸（`13px` 字号、`26px` 最小高度），三种主题都生效；导图比导图框小时不会被放大撑满，导图框的宽高默认按内容自适应（不超过配置的尺寸），工具栏与导图之间不会留出大片空白。
- 点击节点前的折叠圆点展开/收起分支，按住 Ctrl（macOS 为 Cmd）点击可切换整个子树；点击备注圆点打开备注浮层。
- 未在代码块、全局 YAML 或 Options 中固定配色模式时，导图会自动跟随 VitePress 的浅色/深色主题切换。
- 显示尺寸默认取 `markmap.yaml` 中 `size:` 段的 `width: 100%`、`height: 400px`（两者都是上限，框体默认按内容自适应）；可在代码块信息中按块设置 `height`、`width`（如 `height=360 width=720`），或直接修改 `size:` 段调整所有导图的默认值，`markmap.css` 中的 `--markmap-height`、`--markmap-width` 仅作为兜底。
- 渲染后还可拖动边缘或右下角手柄自由调整当前导图框的宽高；支持键盘微调、`Home` 和 **Reset size** 复位，详见上文「在页面上自由缩放」。

布局、主题、折叠层级等 Markmap 初始默认值，以及默认显示尺寸，都在 `docs/.vitepress/theme/components/markmap/markmap.yaml` 统一设置；颜色变量、圆角等页面外观在 `docs/.vitepress/theme/components/markmap/markmap.css` 设置。顶部工具栏的临时预览设置可随导图导出，但不会修改这两个文件。

更多语法（魔术注释 `<!-- markmap: fold -->`、`foldAll` 等）见 [Markmap 文档](https://markmap.js.org/docs/guide/writing)。
