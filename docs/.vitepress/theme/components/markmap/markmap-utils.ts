import type { Markmap, ViewOptions } from '@markmap/view'

export type MarkmapTheme = NonNullable<ViewOptions['theme']>
export type MarkmapMeasurer = NonNullable<ViewOptions['measurer']>

// Markmap 默认用 Canvas 的 measureText() 估算文字宽度；部分浏览器里 Canvas 与实际 SVG
// 文字的字形宽度不一致，导致卡片按偏窄的宽度绘制，文字偏向一侧（纯中文通常不受影响）。
// 用同字体样式的隐藏 SVG <text> 量真实渲染宽度，让卡片测量与最终绘制使用同一套字体度量。
export function createDomTextMeasurer(): { measurer: MarkmapMeasurer; dispose: () => void } {
  const SVG_NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;overflow:hidden;visibility:hidden;pointer-events:none'
  const text = document.createElementNS(SVG_NS, 'text')
  text.setAttribute('xml:space', 'preserve')
  text.style.whiteSpace = 'pre'
  svg.appendChild(text)
  document.body.appendChild(svg)

  const cache = new Map<string, number>()
  const measurer: MarkmapMeasurer = {
    measure(content, font) {
      const key = `${font.style}\0${font.weight}\0${font.size}\0${font.family}\0${content}`
      let width = cache.get(key)
      if (width == null) {
        text.style.fontFamily = font.family
        text.style.fontSize = `${font.size}px`
        text.style.fontWeight = String(font.weight)
        text.style.fontStyle = font.style
        text.textContent = content
        width = text.getComputedTextLength()
        cache.set(key, width)
      }
      return width
    }
  }
  return { measurer, dispose: () => svg.remove() }
}

// cards 主题默认让右侧分支左对齐、左侧分支右对齐，只有单行标签看起来是居中的。
// 保留官方卡片样式及其选项，只把卡片内多行文字统一改为居中；configure() 会生成
// 新的主题实例，因此这里也包装 configure，确保块内 color/colorDepth 等选项生效后仍居中。
export function centerCardsLabels(theme: MarkmapTheme): MarkmapTheme {
  if (theme.name !== 'cards') return theme
  const wrapped: MarkmapTheme = {
    ...theme,
    node: { ...theme.node, textAlign: () => 'center' }
  }
  if (theme.configure) {
    const configure = theme.configure
    wrapped.configure = (options) => centerCardsLabels(configure(options))
  }
  return wrapped
}

// 官方主题的默认节点偏大（16px 字号、32px 高的卡片）。把字号、行高、内边距和最小高度
// 收紧一档，让同样的导图在同样的宽度下更紧凑、节点更小。configure() 会生成新的主题实例，
// 因此这里也包装 configure，确保块内 color/colorDepth 等选项生效后仍然保持紧凑。
export function compactTheme(theme: MarkmapTheme): MarkmapTheme {
  const wrapped: MarkmapTheme = {
    ...theme,
    font: { ...theme.font, size: 13, lineHeight: 17 },
    node: { ...theme.node, padding: [4, 8, 4, 8], minHeight: 26 }
  }
  if (theme.configure) {
    const configure = theme.configure
    wrapped.configure = (options) => compactTheme(configure(options))
  }
  return wrapped
}

interface SvgLabelBackend {
  get?: (key: string) => Element | null
}

interface TextRunGeometry {
  x?: number
  width?: number
}

interface TextPrimitiveGeometry {
  kind?: string
  runs?: TextRunGeometry[]
}

interface LabelNodeItem {
  node?: { id?: string }
  text?: { primitives?: TextPrimitiveGeometry[] }
}

interface LabelFrameState {
  nodes?: LabelNodeItem[]
}

interface AnchorableMarkmap {
  drawFrame: (state: unknown) => void
  frame?: unknown
  theme?: { name?: string }
  backend?: SvgLabelBackend
}

const anchoredMaps = new WeakSet<object>()

function anchorTextRuns(map: AnchorableMarkmap, state: unknown): void {
  if (map.theme?.name !== 'cards') return
  const backend = map.backend
  const get = backend?.get
  const nodes = (state as LabelFrameState | undefined)?.nodes
  if (!backend || typeof get !== 'function' || !Array.isArray(nodes)) return

  for (const item of nodes) {
    const id = item?.node?.id
    const primitives = item?.text?.primitives
    if (id == null || !Array.isArray(primitives)) continue
    const textPrimitives = primitives.filter((primitive) => primitive.kind === 'text' && Array.isArray(primitive.runs))
    if (!textPrimitives.length) continue
    const group = get.call(backend, `node:${id}`)
    if (!group) continue
    const labelGroup = Array.from(group.children).find((child) => child.tagName.toLowerCase() === 'g')
    if (!labelGroup) continue
    const textElements = Array.from(labelGroup.children).filter((child) => child.tagName.toLowerCase() === 'text')

    textPrimitives.forEach((primitive, textIndex) => {
      const textElement = textElements[textIndex]
      if (!textElement) return
      const spans = Array.from(textElement.children).filter((child) => child.tagName.toLowerCase() === 'tspan')
      primitive.runs!.forEach((run, runIndex) => {
        const span = spans[runIndex]
        if (!span || !Number.isFinite(run.x) || !Number.isFinite(run.width)) return
        // Markmap lays runs out from the left edge using measured widths, and cards mirror
        // single-line padding to fake centering. Once zoomed, the browser may rasterize glyphs
        // with slightly different advances, leaving the text visibly off-center. Anchor each
        // run at its measured center so the browser always centers the painted glyphs there.
        const centerX = String((run.x as number) + (run.width as number) / 2)
        if (span.getAttribute('x') !== centerX) span.setAttribute('x', centerX)
        if (span.getAttribute('text-anchor') !== 'middle') span.setAttribute('text-anchor', 'middle')
      })
    })
  }
}

// cards 主题的标签在 SVG 里以 <text>/<tspan> 绘制。每次绘制后把每个 run 的起点改到它的
// 测量中心并设置 text-anchor=middle，这样缩放引起的字形宽度变化也不会让文本偏离卡片中心。
// 同时兼容独立 HTML 导出运行时；Canvas 后端不受 SVG 字体缩放重排影响，直接跳过。
export function anchorCardsText(map: Markmap): void {
  const target = map as unknown as AnchorableMarkmap
  if (anchoredMaps.has(target)) return
  anchoredMaps.add(target)
  const drawFrame = target.drawFrame.bind(map)
  target.drawFrame = (state: unknown) => {
    drawFrame(state)
    anchorTextRuns(target, state)
  }
  if (target.frame) anchorTextRuns(target, target.frame)
}
