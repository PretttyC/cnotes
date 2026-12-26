<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue'
import type { MarkmapViewElement } from '@markmap/element'
import type { Markmap, ViewOptions } from '@markmap/view'
import MarkmapToolbar from './MarkmapToolbar.vue'
import { anchorCardsText, centerCardsLabels, compactTheme, createDomTextMeasurer } from './markmap-utils'
import markmapYaml from './markmap.yaml?raw'

const props = defineProps<{ source: string; height?: string; width?: string }>()

type ExportFormat = 'svg' | 'png' | 'html' | 'markdown'
type RendererName = 'svg' | 'canvas'

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/
const LAYOUTS = ['tree', 'two-sided', 'org-chart']
const THEMES = ['classic', 'cards', 'minimal']
const SCHEMES = ['light', 'dark', 'auto']
const MIN_WIDTH = 320
const MIN_HEIGHT = 260
const KEYBOARD_STEP = 16
const KEYBOARD_STEP_LARGE = 48
const UI_SCALE_MIN = 0.6
const UI_SCALE_MAX = 2.2
const BAR_SCALE_MAX = 1.5
// Bands an auto-sized frame keeps above and below the drawing so the toolbars pinned to the frame
// corners never slide under it: each toolbar's inset, its height at the current toolbar scale and
// an 8px gap. The same numbers are the padding of <markmap-view>, which is what shrinks the area
// fit() measures. REVEAL_HEIGHT is the button's height in markmap.css; TOOLBAR_HEIGHT is the
// official toolbar's own height, which TOOLBAR_SCALE shrinks.
const REVEAL_INSET = 6
const TOOLBAR_INSET = 16
const REVEAL_HEIGHT = 22
const TOOLBAR_HEIGHT = 34
const TOOLBAR_SCALE = 0.8
const TOOLBAR_GAP = 8
const AUTO_HEIGHT_MIN = 180

type Size = { width: number; height: number }
type ResizeAxis = 'width' | 'height' | 'both'
type DragState = {
  axis: ResizeAxis
  pointerId: number
  startX: number
  startY: number
  startWidth: number
  startHeight: number
  startDisplayWidth: number
  startDisplayHeight: number
  changed: boolean
}

const markdown = computed(() => {
  const source = props.source
  try {
    return decodeURIComponent(escape(atob(source)))
  } catch {
    return source
  }
})

const root = ref<HTMLElement>()
const container = ref<HTMLElement>()
const sizeStyle = computed(() => {
  const style: Record<string, string> = {}
  if (props.height) style['--markmap-height'] = props.height
  if (props.width) style['--markmap-width'] = props.width
  return style
})
const manualSize = ref<Size | null>(null)
const toolbarVisible = ref(false)
const uiScale = ref(1)
const barScale = ref(1)
const toolbarToggle = ref<HTMLButtonElement | null>(null)
const toolbarRegionId = `${useId()}-toolbar`
const actualSize = ref<Size>({ width: 0, height: 0 })
const baselineSize = ref<Size | null>(null)
const autoSize = ref<Size | null>(null)
const resizeFloor = ref<Size>({ width: MIN_WIDTH, height: MIN_HEIGHT })
const maxWidthLimit = ref(Number.POSITIVE_INFINITY)
const resizeAxis = ref<ResizeAxis | null>(null)
const resizeHintVisible = ref(false)
const frameStyle = computed(() => {
  const style: Record<string, string> = {
    ...sizeStyle.value,
    '--mm-ui-scale': uiScale.value.toFixed(2),
    '--mm-bar-scale': barScale.value.toFixed(2),
    '--mm-toolbar-scale': TOOLBAR_SCALE.toFixed(2)
  }
  if (manualSize.value) {
    style.width = `${manualSize.value.width}px`
    style.height = `${manualSize.value.height}px`
  } else if (autoSize.value) {
    // The frame hugs the drawing; the configured size stays the upper bound.
    style.width = `${autoSize.value.width}px`
    style.height = `${autoSize.value.height}px`
    style.maxWidth = 'var(--markmap-width, 100%)'
    style.maxHeight = 'var(--markmap-height, 480px)'
  }
  return style
})
const currentWidth = computed(() => manualSize.value?.width ?? actualSize.value.width)
const currentHeight = computed(() => manualSize.value?.height ?? actualSize.value.height)
const resizeReadout = computed(() => `${currentWidth.value || 0} × ${currentHeight.value || 0}`)
const showResizeReadout = computed(() => resizeAxis.value !== null || resizeHintVisible.value)
const ariaMinWidth = computed(() => Math.min(resizeFloor.value.width, maxWidthLimit.value))
const ariaMaxWidth = computed(() => Number.isFinite(maxWidthLimit.value) ? Math.floor(maxWidthLimit.value) : undefined)
const toolbar = reactive({
  layout: 'tree',
  theme: 'classic',
  colorScheme: '',
  wrapWidth: null as number | null,
  foldLevel: null as number | null,
  renderer: 'svg' as RendererName
})

let view: MarkmapViewElement | undefined
let zoomMap: Markmap | undefined
let stopZoomListener: (() => void) | undefined
let parse: typeof import('@markmap/parse') | undefined
let yaml: typeof import('yaml') | undefined
let disposeMeasurer: (() => void) | undefined
let buildViewOptions: ((text: string) => ViewOptions) | undefined
let buildElementMarkdown: ((text: string) => string) | undefined
let exportMarkdownFor: ((text: string) => string) | undefined
let readMergedOptions: ((text: string) => Record<string, unknown>) | undefined
let overrides: Record<string, unknown> = {}
let themeColorObserver: MutationObserver | undefined
let frameObserver: ResizeObserver | undefined
let dragState: DragState | null = null
let activeHandle: HTMLElement | null = null
let fitFrame: number | undefined
let fitImmediately = false

function availableWidthForResize(): number {
  const parent = root.value?.parentElement
  if (!parent) return root.value?.getBoundingClientRect().width || MIN_WIDTH
  const style = getComputedStyle(parent)
  const width = parent.clientWidth
    - (parseFloat(style.paddingLeft) || 0)
    - (parseFloat(style.paddingRight) || 0)
  return width > 0 ? width : (root.value?.getBoundingClientRect().width || MIN_WIDTH)
}

function measureFrame(fromScheduledFit = false): void {
  const el = root.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const width = Math.round(rect.width)
  const height = Math.round(rect.height)
  const changed = actualSize.value.width > 0 && (actualSize.value.width !== width || actualSize.value.height !== height)
  if (actualSize.value.width !== width || actualSize.value.height !== height) {
    actualSize.value = { width, height }
  }
  const maxWidth = Math.max(1, Math.floor(availableWidthForResize()))
  if (maxWidthLimit.value !== maxWidth) maxWidthLimit.value = maxWidth
  if (!manualSize.value) {
    const floorWidth = Math.min(MIN_WIDTH, Math.max(1, width))
    const floorHeight = Math.min(MIN_HEIGHT, Math.max(1, height))
    if (resizeFloor.value.width !== floorWidth || resizeFloor.value.height !== floorHeight) {
      resizeFloor.value = { width: floorWidth, height: floorHeight }
    }
  }
  if (!manualSize.value && !dragState && width > 0 && height > 0) {
    baselineSize.value = { width, height }
  }
  if (changed && !dragState && !fromScheduledFit) scheduleFit()
  refreshUiScale()
  updateAutoSize()
}

function resizeBounds(): { minWidth: number; minHeight: number; maxWidth: number } {
  const maxWidth = Math.max(1, Math.floor(availableWidthForResize()))
  return {
    minWidth: Math.max(1, Math.min(resizeFloor.value.width, maxWidth)),
    minHeight: Math.max(1, resizeFloor.value.height),
    maxWidth
  }
}

function clampResize(width: number, height: number, bounds: { minWidth: number; minHeight: number; maxWidth: number }): Size {
  return {
    width: Math.round(Math.max(bounds.minWidth, Math.min(bounds.maxWidth, width))),
    height: Math.round(Math.max(bounds.minHeight, height))
  }
}

function applyFit(immediate = false): void {
  const map = view?.mm
  if (!map) return
  if (!immediate) {
    map.fit()
    return
  }
  // Resize drags need synchronous transforms so the map tracks every frame instead of restarting an animation.
  const options = map.options
  const duration = options.duration
  options.duration = 0
  try {
    map.fit()
  } finally {
    options.duration = duration
  }
}

function scheduleFit(options: { immediate?: boolean } = {}): void {
  if (typeof requestAnimationFrame !== 'function') {
    applyFit(options.immediate)
    return
  }
  const pending = fitFrame !== undefined
  if (pending) cancelAnimationFrame(fitFrame)
  if (options.immediate) fitImmediately = true
  else if (!pending) fitImmediately = false
  fitFrame = requestAnimationFrame(() => {
    fitFrame = undefined
    const immediate = fitImmediately
    fitImmediately = false
    measureFrame(true)
    applyFit(immediate)
  })
}

function readFitScale(map: Markmap | undefined): number | undefined {
  const value = (map as unknown as { fitScale?: number } | undefined)?.fitScale
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

// Linear size of the frame relative to the size it was first laid out at, so dragging the
// resize handles grows or shrinks the toolbars together with the map area.
function frameScale(): number {
  const base = baselineSize.value
  const width = currentWidth.value
  const height = currentHeight.value
  if (!base || !width || !height) return 1
  const ratio = Math.sqrt((width / base.width) * (height / base.height))
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1
}

// Toolbars follow the frame size times the map zoom; the zoom ratio is relative to the fitted
// scale, so a freshly fitted map keeps the toolbars at the frame's size.
function applyUiScale(k: number): void {
  const fitScale = readFitScale(view?.mm)
  const zoomRatio = fitScale && Number.isFinite(k) && k > 0 ? k / fitScale : 1
  const next = Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, frameScale() * zoomRatio))
  if (Math.abs(next - uiScale.value) < 0.005) return
  uiScale.value = next
  barScale.value = Math.min(BAR_SCALE_MAX, next)
}

function refreshUiScale(): void {
  applyUiScale(view?.mm?.transform.k ?? 1)
}

// Space the two toolbars need above and below the drawing at the current toolbar scale. Keep this
// in sync with the padding of <markmap-view> in markmap.css.
function toolbarBands(): { top: number; bottom: number } {
  const scale = uiScale.value
  return {
    top: REVEAL_INSET + TOOLBAR_GAP + REVEAL_HEIGHT * scale,
    bottom: TOOLBAR_INSET + TOOLBAR_GAP + TOOLBAR_HEIGHT * TOOLBAR_SCALE * scale
  }
}

// Size the frame to the drawing: a small map no longer sits in the middle of a large empty box, so
// the toolbars pinned to the frame corners stay close to it. The scale is the one fit() would pick
// at the available width, so the frame never shrinks the drawing; the configured size stays the
// upper bound, and a manually resized frame keeps its size.
function updateAutoSize(): void {
  if (manualSize.value || dragState) return
  const map = view?.mm
  const bounds = map?.result?.bounds
  if (!view || !map || !bounds) return
  const available = availableWidthForResize()
  const values = [bounds.width, bounds.height, available]
  if (!values.every((value) => Number.isFinite(value) && value > 0)) return
  const padding = map.options.fitPadding ?? 20
  const maxScale = map.options.fitMaxScale ?? 2
  const { top, bottom } = toolbarBands()
  const scale = Math.min((available - 2 * padding - 2) / bounds.width, maxScale, heightScaleLimit(bounds.height, padding, top, bottom))
  if (!Number.isFinite(scale) || scale <= 0) return
  const width = Math.max(MIN_WIDTH, Math.ceil(bounds.width * scale + 2 * padding + 2))
  const height = Math.max(AUTO_HEIGHT_MIN, Math.ceil(bounds.height * scale + 2 * padding + top + bottom + 2))
  const previous = autoSize.value
  if (previous && Math.abs(previous.width - width) <= 2 && Math.abs(previous.height - height) <= 2) return
  autoSize.value = { width, height }
  scheduleFit({ immediate: true })
}

// The configured height caps the frame, so a tall drawing has to shrink until it fits; that scale
// also decides how wide the frame should be, otherwise the drawing would sit in a wide empty box.
// Read the cap from the style rather than from the current frame, which a drag may have shrunk.
function heightScaleLimit(boundsHeight: number, padding: number, top: number, bottom: number): number {
  const el = root.value
  if (!el) return Number.POSITIVE_INFINITY
  const maxHeight = getComputedStyle(el).maxHeight
  const cap = maxHeight.endsWith('px') ? parseFloat(maxHeight) : Number.NaN
  if (!Number.isFinite(cap) || cap <= 0) return Number.POSITIVE_INFINITY
  const scale = (cap - 2 - top - bottom - 2 * padding) / boundsHeight
  return scale > 0 ? scale : Number.POSITIVE_INFINITY
}

function onViewRender(): void {
  subscribeZoom()
  updateAutoSize()
}

function subscribeZoom(): void {
  const map = view?.mm
  if (!map || map === zoomMap) return
  stopZoomListener?.()
  zoomMap = map
  stopZoomListener = map.on('zoom', (transform) => {
    applyUiScale(transform.k)
  })
  applyUiScale(map.transform.k)
}

function removeResizeListeners(): void {
  window.removeEventListener('pointermove', onResizePointerMove)
  window.removeEventListener('pointerup', onResizePointerEnd)
  window.removeEventListener('pointercancel', onResizePointerEnd)
  document.documentElement.classList.remove('mm-resizing', 'mm-resizing-width', 'mm-resizing-height', 'mm-resizing-both')
}

function endResize(options: { fit?: boolean } = {}): void {
  const state = dragState
  if (!state) return
  dragState = null
  removeResizeListeners()
  if (activeHandle?.hasPointerCapture?.(state.pointerId)) activeHandle.releasePointerCapture(state.pointerId)
  activeHandle = null
  resizeAxis.value = null
  if (options.fit && state.changed) scheduleFit({ immediate: true })
}

function onResizePointerDown(axis: ResizeAxis, event: PointerEvent): void {
  if (!root.value || event.button !== 0) return
  if (dragState) endResize()
  event.preventDefault()
  const rect = root.value.getBoundingClientRect()
  dragState = {
    axis,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startWidth: rect.width,
    startHeight: rect.height,
    startDisplayWidth: Math.round(rect.width),
    startDisplayHeight: Math.round(rect.height),
    changed: false
  }
  activeHandle = event.currentTarget as HTMLElement
  activeHandle.setPointerCapture?.(event.pointerId)
  resizeAxis.value = axis
  document.documentElement.classList.add('mm-resizing', `mm-resizing-${axis}`)
  window.addEventListener('pointermove', onResizePointerMove, { passive: false })
  window.addEventListener('pointerup', onResizePointerEnd)
  window.addEventListener('pointercancel', onResizePointerEnd)
}

function onResizePointerMove(event: PointerEvent): void {
  const state = dragState
  if (!state || event.pointerId !== state.pointerId || !root.value) return
  event.preventDefault()
  const dx = event.clientX - state.startX
  const dy = event.clientY - state.startY
  if (dx === 0 && dy === 0) return
  const bounds = resizeBounds()
  const next = clampResize(
    state.axis === 'height' ? state.startWidth : state.startWidth + dx,
    state.axis === 'width' ? state.startHeight : state.startHeight + dy,
    bounds
  )
  if (Math.round(next.width) === state.startDisplayWidth && Math.round(next.height) === state.startDisplayHeight) return
  manualSize.value = next
  state.changed = true
  scheduleFit({ immediate: true })
}

function onResizePointerEnd(event: PointerEvent): void {
  if (!dragState || event.pointerId !== dragState.pointerId) return
  endResize({ fit: true })
}

function onResizeKeyDown(axis: ResizeAxis, event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === 'Home') {
    event.preventDefault()
    resetSize()
    return
  }
  const step = event.shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP
  let dx = 0
  let dy = 0
  if (axis !== 'height') {
    if (event.key === 'ArrowRight') dx = step
    else if (event.key === 'ArrowLeft') dx = -step
  }
  if (axis !== 'width') {
    if (event.key === 'ArrowDown') dy = step
    else if (event.key === 'ArrowUp') dy = -step
  }
  if (!dx && !dy) return
  const rect = root.value?.getBoundingClientRect()
  if (!rect) return
  event.preventDefault()
  const base = manualSize.value ?? { width: Math.round(rect.width), height: Math.round(rect.height) }
  const bounds = resizeBounds()
  manualSize.value = clampResize(base.width + dx, base.height + dy, bounds)
  scheduleFit()
}

function resetSize(): void {
  if (!manualSize.value) return
  manualSize.value = null
  scheduleFit()
}

async function setToolbarVisible(visible: boolean): Promise<void> {
  if (toolbarVisible.value === visible) return
  toolbarVisible.value = visible
  await nextTick()
  scheduleFit()
  if (visible) {
    root.value?.querySelector<HTMLElement>('.mm-editor-bar button')?.focus()
  } else {
    toolbarToggle.value?.focus()
  }
}

function currentColorScheme(): 'light' | 'dark' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function syncToolbarState(text: string): void {
  if (!view || !buildViewOptions || !readMergedOptions) return
  const raw = readMergedOptions(text)
  const options = buildViewOptions(text)
  const layout = typeof options.layout === 'string' ? options.layout : options.layout?.name
  if (layout && LAYOUTS.includes(layout)) toolbar.layout = layout
  if (options.theme?.name) toolbar.theme = options.theme.name
  toolbar.colorScheme = typeof raw.colorScheme === 'string' && SCHEMES.includes(raw.colorScheme) ? raw.colorScheme : ''
  toolbar.wrapWidth = typeof options.wrapWidth === 'number' ? options.wrapWidth : null
  toolbar.foldLevel = typeof options.foldLevel === 'number' ? options.foldLevel : null
  toolbar.renderer = view.renderer === 'canvas' ? 'canvas' : 'svg'
}

function syncColorScheme(): void {
  if (!view || !buildViewOptions) return
  const options = buildViewOptions(markdown.value)
  if (options.colorScheme !== view.options.colorScheme) view.options = options
}

function renderMap(value: string, options: { fit?: boolean } = {}): void {
  if (!view || !buildViewOptions || !buildElementMarkdown) return
  view.options = buildViewOptions(value)
  view.markdown = buildElementMarkdown(value)
  if (options.fit) view.mm?.fit()
}

onMounted(async () => {
  const [element, parseModule, viewModule, yamlModule] = await Promise.all([
    import('@markmap/element'),
    import('@markmap/parse'),
    import('@markmap/view'),
    import('yaml')
  ])
  parse = parseModule
  yaml = yamlModule

  let markmapDefaults: Record<string, unknown> = {}
  try {
    const config = yaml.parse(markmapYaml) as Record<string, unknown> | null
    const options = config?.markmap
    if (options && typeof options === 'object') markmapDefaults = options as Record<string, unknown>
  } catch (error) {
    console.warn('[markmap] 全局 YAML 配置解析失败，已忽略：', error)
  }

  const domMeasurer = createDomTextMeasurer()
  disposeMeasurer = domMeasurer.dispose

  const readOptions = (text: string) => {
    const parsed = parse!.parse(text)
    const blockOptions = parsed.frontmatter?.markmap
    const raw: Record<string, unknown> = {
      ...markmapDefaults,
      ...(blockOptions && typeof blockOptions === 'object' ? blockOptions : {})
    }
    return { frontmatter: parsed.frontmatter ?? {}, raw }
  }

  const mergedOptions = (text: string) => {
    const raw = { ...readOptions(text).raw }
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete raw[key]
      else raw[key] = value
    }
    return raw
  }

  // resolveViewOptions omits the theme when it is the built-in default (classic), which would
  // leave it uncompacted. Resolving again against a base theme materialises it.
  let baseTheme: ViewOptions['theme'] | undefined
  const resolveOptions = (raw: Record<string, unknown>): ViewOptions => {
    const { options } = viewModule.resolveViewOptions({}, raw)
    if (options.theme) return options
    const requested = typeof raw.theme === 'string' ? raw.theme : 'classic'
    baseTheme ??= viewModule.resolveViewOptions({}, { theme: 'cards' }).options.theme
    if (!baseTheme) return options
    const retry = viewModule.resolveViewOptions({ theme: baseTheme }, { ...raw, theme: requested }).options
    return retry.theme?.name === requested ? retry : options
  }

  const viewOptionsFor = (text: string): ViewOptions => {
    const raw = { ...mergedOptions(text) }
    if (raw.colorScheme == null) raw.colorScheme = currentColorScheme()
    const options = resolveOptions(raw)
    if (options.theme) options.theme = compactTheme(centerCardsLabels(options.theme))
    options.measurer = domMeasurer.measurer
    return options
  }

  const elementMarkdownFor = (text: string): string => {
    const { frontmatter } = readOptions(text)
    const options = { ...mergedOptions(text) }
    // The theme is handed to the element as a resolved object in view options; keeping its name in
    // the frontmatter would make the element resolve the built-in theme again and drop our overrides.
    delete options.theme
    if (options.colorScheme == null) delete options.colorScheme
    const hasOptions = Object.keys(options).length > 0
    const nextFrontmatter: Record<string, unknown> = { ...frontmatter }
    if (hasOptions) nextFrontmatter.markmap = options
    else delete nextFrontmatter.markmap
    const yamlText = yaml!.stringify(nextFrontmatter).trimEnd()
    const body = text.replace(FRONTMATTER_RE, '')
    return yamlText ? `---\n${yamlText}\n---\n${body}` : body
  }

  readMergedOptions = mergedOptions
  buildViewOptions = viewOptionsFor
  buildElementMarkdown = elementMarkdownFor
  exportMarkdownFor = (text: string) => {
    const { frontmatter } = readOptions(text)
    const options = { ...mergedOptions(text) }
    const nextFrontmatter: Record<string, unknown> = { ...frontmatter }
    if (Object.keys(options).length > 0) nextFrontmatter.markmap = options
    else delete nextFrontmatter.markmap
    const yamlText = yaml!.stringify(nextFrontmatter).trimEnd()
    const body = text.replace(FRONTMATTER_RE, '')
    return yamlText ? `---\n${yamlText}\n---\n${body}` : body
  }

  if (!container.value) return
  const el = document.createElement('markmap-view') as MarkmapViewElement
  el.setAttribute('toolbar', '')
  el.style.height = '100%'
  el.options = viewOptionsFor(markdown.value)
  el.markdown = elementMarkdownFor(markdown.value)
  container.value.replaceChildren(el)
  view = el
  if (view.mm) anchorCardsText(view.mm)
  el.addEventListener('render', onViewRender)
  subscribeZoom()
  syncToolbarState(markdown.value)

  themeColorObserver = new MutationObserver(syncColorScheme)
  themeColorObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  if (root.value) {
    frameObserver = new ResizeObserver(measureFrame)
    frameObserver.observe(root.value)
    if (root.value.parentElement) frameObserver.observe(root.value.parentElement)
    measureFrame()
  }
})

watch(markdown, (value) => {
  overrides = {}
  manualSize.value = null
  if (!view) return
  renderMap(value)
  syncToolbarState(value)
})

watch(() => [props.width, props.height], () => {
  if (!manualSize.value) return
  manualSize.value = null
  scheduleFit()
})

function onLayoutChange(value: string): void {
  if (!view || !LAYOUTS.includes(value)) return
  overrides.layout = value
  renderMap(markdown.value, { fit: true })
  syncToolbarState(markdown.value)
}

function onThemeChange(value: string): void {
  if (!view || !THEMES.includes(value)) return
  overrides.theme = value
  renderMap(markdown.value, { fit: true })
  syncToolbarState(markdown.value)
}

function onColorSchemeChange(value: string): void {
  if (!view || (value !== '' && !SCHEMES.includes(value))) return
  overrides.colorScheme = value === '' ? undefined : value
  renderMap(markdown.value)
  syncToolbarState(markdown.value)
}

function onWrapWidthChange(value: number | null): void {
  if (!view) return
  overrides.wrapWidth = value ?? undefined
  renderMap(markdown.value, { fit: true })
  syncToolbarState(markdown.value)
}

function onFoldLevelChange(value: number | null): void {
  if (!view) return
  overrides.foldLevel = value ?? undefined
  renderMap(markdown.value)
  const map = view.mm
  if (value == null) map?.expandAll()
  else map?.foldToLevel(value)
  syncToolbarState(markdown.value)
}

function onRendererChange(value: string): void {
  if (!view || (value !== 'svg' && value !== 'canvas')) return
  if (view.renderer === value) return
  view.renderer = value
  // 切换 renderer 时 <markmap-view> 会重建 Markmap 实例，需要重新挂上居中锚点。
  if (view.mm) anchorCardsText(view.mm)
  subscribeZoom()
  updateAutoSize()
  syncToolbarState(markdown.value)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char] ?? char))
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportTitle(text: string): string {
  const { frontmatter } = parse!.parse(text)
  if (typeof frontmatter?.title === 'string' && frontmatter.title.trim()) return frontmatter.title.trim()
  const heading = text.replace(FRONTMATTER_RE, '').match(/^\s*#\s+(.+)$/m)
  return heading?.[1].replace(/[*_`~]/g, '').trim() || 'Markmap'
}

function buildExportHtml(text: string, runtime: string): string {
  const options: Record<string, unknown> = { ...mergedOptionsForExport(text) }
  if (options.colorScheme == null) options.colorScheme = currentColorScheme()
  const viewMarkdown = buildElementMarkdown!(text)
  const payload = JSON.stringify({ options, viewMarkdown }).replace(/</g, '\\u003c')
  const safeRuntime = runtime.replace(/<\/script/gi, '<\\/script')
  const sourceMarkdown = exportMarkdownFor!(text)
  const colorMode = options.colorScheme === 'auto' ? 'auto' : options.colorScheme === 'dark' ? 'dark' : 'light'
  return [
    '<!DOCTYPE html>',
    `<html lang="zh-CN" data-color-scheme="${colorMode}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(exportTitle(text))}</title>`,
    '<style>html,body{height:100%;margin:0;overflow:hidden;background:#fff}body>markmap-view{display:block;width:100%;height:100%}html[data-color-scheme="dark"],html[data-color-scheme="dark"] body{background:#1e1e1e}@media(prefers-color-scheme:dark){html[data-color-scheme="auto"],html[data-color-scheme="auto"] body{background:#1e1e1e}}</style>',
    '</head>',
    '<body>',
    `<script id="markmap-data" type="application/json">${payload}<\/script>`,
    `<script id="markmap-source" type="text/markdown">${escapeHtml(sourceMarkdown)}<\/script>`,
    `<script>${safeRuntime}<\/script>`,
    '</body>',
    '</html>',
    ''
  ].join('\n')
}

function mergedOptionsForExport(text: string): Record<string, unknown> {
  return { ...readMergedOptions!(text) }
}

async function exportMap(format: ExportFormat): Promise<void> {
  const map = view?.mm
  if (!map?.result || !buildElementMarkdown || !exportMarkdownFor || !readMergedOptions) return
  try {
    if (format === 'markdown') {
      downloadBlob(new Blob([exportMarkdownFor(markdown.value)], { type: 'text/markdown;charset=utf-8' }), 'markmap.md')
      return
    }
    if (format === 'html') {
      const { default: runtime } = await import('../../../cache/markmap/markmap-runtime.js?raw')
      const html = buildExportHtml(markdown.value, runtime)
      downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'markmap.html')
      return
    }
    const scheme = map.options.colorScheme ?? 'light'
    if (format === 'svg') {
      const { toSVGString } = await import('@markmap/render')
      downloadBlob(new Blob([toSVGString(map.result, { colorScheme: scheme })], { type: 'image/svg+xml;charset=utf-8' }), 'markmap.svg')
      return
    }
    const { toPNG } = await import('@markmap/canvas')
    const colorScheme = scheme === 'auto'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : scheme
    const png = await toPNG(map.result, { colorScheme })
    downloadBlob(png, 'markmap.png')
  } catch (error) {
    console.error('[markmap] 导出失败：', error)
  }
}

onBeforeUnmount(() => {
  endResize()
  removeResizeListeners()
  frameObserver?.disconnect()
  frameObserver = undefined
  if (fitFrame !== undefined) {
    cancelAnimationFrame(fitFrame)
    fitFrame = undefined
  }
  themeColorObserver?.disconnect()
  disposeMeasurer?.()
  stopZoomListener?.()
  stopZoomListener = undefined
  zoomMap = undefined
  view?.removeEventListener('render', onViewRender)
  view?.remove()
  view = undefined
})
</script>

<template>
  <div
    ref="root"
    class="markmap-block"
    :class="{ 'is-resized': manualSize !== null, 'is-resizing': resizeAxis !== null }"
    :style="frameStyle"
  >
    <MarkmapToolbar
      v-if="toolbarVisible"
      :id="toolbarRegionId"
      :layout="toolbar.layout"
      :theme="toolbar.theme"
      :color-scheme="toolbar.colorScheme"
      :wrap-width="toolbar.wrapWidth"
      :fold-level="toolbar.foldLevel"
      :renderer="toolbar.renderer"
      :resized="manualSize !== null"
      @update:layout="onLayoutChange"
      @update:theme="onThemeChange"
      @update:color-scheme="onColorSchemeChange"
      @update:wrap-width="onWrapWidthChange"
      @update:fold-level="onFoldLevelChange"
      @update:renderer="onRendererChange"
      @reset-size="resetSize"
      @export="exportMap"
      @collapse-toolbar="setToolbarVisible(false)"
    />
    <button
      v-else
      ref="toolbarToggle"
      type="button"
      class="mm-toolbar-reveal"
      aria-label="显示工具栏"
      title="显示工具栏"
      :aria-controls="toolbarRegionId"
      aria-expanded="false"
      @click="setToolbarVisible(true)"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M2 4h12M2 8h12M2 12h12M5 2.5v3M11 6.5v3M7 10.5v3" />
      </svg>
      <span>工具栏</span>
    </button>
    <div class="markmap-stage">
      <div ref="container" class="markmap-map" />
      <div
        class="mm-resize-readout"
        :class="{ 'is-visible': showResizeReadout }"
        aria-hidden="true"
      >{{ resizeReadout }}</div>
      <div
        class="mm-resize-handle mm-resize-width"
        role="separator"
        aria-label="调整导图宽度"
        aria-orientation="vertical"
        :aria-valuenow="currentWidth || undefined"
        :aria-valuemin="ariaMinWidth"
        :aria-valuemax="ariaMaxWidth"
        title="拖动调整宽度 · 双击重置"
        tabindex="0"
        @pointerdown="onResizePointerDown('width', $event)"
        @lostpointercapture="onResizePointerEnd"
        @keydown="onResizeKeyDown('width', $event)"
        @dblclick="resetSize"
        @focus="resizeHintVisible = true"
        @blur="resizeHintVisible = false"
      />
      <div
        class="mm-resize-handle mm-resize-height"
        role="separator"
        aria-label="调整导图高度"
        aria-orientation="horizontal"
        :aria-valuenow="currentHeight || undefined"
        :aria-valuemin="resizeFloor.height"
        title="拖动调整高度 · 双击重置"
        tabindex="0"
        @pointerdown="onResizePointerDown('height', $event)"
        @lostpointercapture="onResizePointerEnd"
        @keydown="onResizeKeyDown('height', $event)"
        @dblclick="resetSize"
        @focus="resizeHintVisible = true"
        @blur="resizeHintVisible = false"
      />
      <button
        type="button"
        class="mm-resize-handle mm-resize-corner"
        aria-label="调整导图宽度和高度"
        title="拖动调整大小 · 双击重置"
        @pointerdown="onResizePointerDown('both', $event)"
        @lostpointercapture="onResizePointerEnd"
        @keydown="onResizeKeyDown('both', $event)"
        @dblclick="resetSize"
        @focus="resizeHintVisible = true"
        @blur="resizeHintVisible = false"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M15 7L7 15M15 11L11 15" /></svg>
      </button>
    </div>
  </div>
</template>
