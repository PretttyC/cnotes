import type { ViewOptions } from '@markmap/view'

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
