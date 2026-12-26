<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

type MenuName = 'export' | 'options'
type ExportFormat = 'svg' | 'png' | 'html' | 'markdown'

const props = defineProps<{
  id?: string
  layout: string
  theme: string
  colorScheme: string
  wrapWidth: number | null
  foldLevel: number | null
  renderer: string
  resized: boolean
}>()

const emit = defineEmits<{
  (event: 'update:layout', value: string): void
  (event: 'update:theme', value: string): void
  (event: 'update:color-scheme', value: string): void
  (event: 'update:wrap-width', value: number | null): void
  (event: 'update:fold-level', value: number | null): void
  (event: 'update:renderer', value: string): void
  (event: 'reset-size'): void
  (event: 'export', format: ExportFormat): void
  (event: 'collapse-toolbar'): void
}>()

const layouts = [
  { value: 'tree', label: 'Tree' },
  { value: 'two-sided', label: 'Two-sided' },
  { value: 'org-chart', label: 'Org chart' }
]
const themes = [
  { value: 'classic', label: 'Classic' },
  { value: 'cards', label: 'Cards' },
  { value: 'minimal', label: 'Minimal' }
]
const exportsList: { value: ExportFormat; label: string; icon: string }[] = [
  { value: 'svg', label: 'SVG image', icon: 'M3 3h10v10H3z M3 11l3-3 2.5 2.5L10 9l3 3' },
  { value: 'png', label: 'PNG image', icon: 'M3 3h10v10H3z M3 11l3-3 2.5 2.5L10 9l3 3 M6 6h.01' },
  { value: 'html', label: 'Interactive HTML', icon: 'M5 5l-3 3 3 3 M11 5l3 3-3 3 M9 3l-2 10' },
  { value: 'markdown', label: 'Markdown', icon: 'M2 4h12v8H2z M4 9V7l1.5 1.5L7 7v2 M10 7v2 M8.5 8.5L10 10l1.5-1.5' }
]

const root = ref<HTMLElement | null>(null)
const openMenu = ref<MenuName | null>(null)

function toggleMenu(menu: MenuName): void {
  openMenu.value = openMenu.value === menu ? null : menu
}
function closeMenus(): void {
  openMenu.value = null
}
function onPointerDown(event: PointerEvent): void {
  const target = event.target
  if (root.value && target instanceof Node && !root.value.contains(target)) closeMenus()
}
function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !openMenu.value) return
  const menu = openMenu.value
  closeMenus()
  root.value?.querySelector<HTMLElement>(`[data-menu-trigger="${menu}"]`)?.focus()
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeyDown)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeyDown)
})

function update(key: 'layout' | 'theme', value: string): void {
  if (key === 'layout') emit('update:layout', value)
  else emit('update:theme', value)
}
function onExport(format: ExportFormat): void {
  closeMenus()
  emit('export', format)
}
function onColorChange(event: Event): void {
  emit('update:color-scheme', (event.target as HTMLSelectElement).value)
}
function onNumberChange(key: 'wrapWidth' | 'foldLevel', event: Event): void {
  const raw = (event.target as HTMLInputElement).value.trim()
  const parsed = raw === '' ? null : Number(raw)
  const value = parsed != null && Number.isFinite(parsed) ? Math.max(0, parsed) : null
  if (key === 'wrapWidth') emit('update:wrap-width', value)
  else emit('update:fold-level', value == null ? null : Math.floor(value))
}
function onRendererChange(event: Event): void {
  emit('update:renderer', (event.target as HTMLSelectElement).value)
}
</script>

<template>
  <div :id="props.id" ref="root" class="mm-editor-bar" role="toolbar" aria-label="Markmap controls">
    <div class="mm-bar-group">
      <div class="mm-menu">
        <button
          type="button"
          class="mm-btn mm-trigger"
          data-menu-trigger="export"
          aria-haspopup="menu"
          :aria-expanded="openMenu === 'export'"
          @click="toggleMenu('export')"
        >
          Export
          <svg class="mm-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
        </button>
        <div v-if="openMenu === 'export'" class="mm-menu-panel mm-export-panel" role="menu" aria-label="Export">
          <button
            v-for="item in exportsList"
            :key="item.value"
            type="button"
            class="mm-menu-item"
            role="menuitem"
            @click="onExport(item.value)"
          >
            <svg class="mm-item-icon" viewBox="0 0 16 16" aria-hidden="true"><path :d="item.icon" /></svg>
            {{ item.label }}
          </button>
        </div>
      </div>
      <button
        v-if="props.resized"
        type="button"
        class="mm-btn"
        title="Restore the configured map size"
        @click="emit('reset-size')"
      >Reset size</button>
    </div>

    <div class="mm-bar-spacer" />

    <div class="mm-bar-controls">
      <div class="mm-segmented" role="radiogroup" aria-label="Layout">
        <button
          v-for="item in layouts"
          :key="item.value"
          type="button"
          role="radio"
          :aria-checked="props.layout === item.value"
          :class="{ 'is-active': props.layout === item.value }"
          @click="update('layout', item.value)"
        >{{ item.label }}</button>
      </div>
      <div class="mm-segmented" role="radiogroup" aria-label="Theme">
        <button
          v-for="item in themes"
          :key="item.value"
          type="button"
          role="radio"
          :aria-checked="props.theme === item.value"
          :class="{ 'is-active': props.theme === item.value }"
          @click="update('theme', item.value)"
        >{{ item.label }}</button>
      </div>
      <div class="mm-menu">
        <button
          type="button"
          class="mm-btn mm-trigger"
          data-menu-trigger="options"
          aria-haspopup="dialog"
          :aria-expanded="openMenu === 'options'"
          @click="toggleMenu('options')"
        >
          Options
          <svg class="mm-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
        </button>
        <div v-if="openMenu === 'options'" class="mm-menu-panel mm-options-panel" role="dialog" aria-label="Options">
          <label class="mm-field">
            <span>Colors</span>
            <select :value="props.colorScheme" @change="onColorChange">
              <option value="">Follow this site</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="auto">Follow the reader's system</option>
            </select>
          </label>
          <label class="mm-field">
            <span>Wrap labels at</span>
            <input
              type="number"
              min="0"
              step="20"
              placeholder="px"
              :value="props.wrapWidth ?? ''"
              @change="onNumberChange('wrapWidth', $event)"
            />
          </label>
          <label class="mm-field">
            <span>Fold from level</span>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="none"
              :value="props.foldLevel ?? ''"
              @change="onNumberChange('foldLevel', $event)"
            />
          </label>
          <label class="mm-field">
            <span>Renderer</span>
            <select :value="props.renderer" @change="onRendererChange">
              <option value="svg">SVG</option>
              <option value="canvas">Canvas</option>
            </select>
          </label>
          <div class="mm-divider" />
          <p class="mm-hint">Preview changes apply to this map and its exports. Reload resets them; edit YAML or frontmatter to keep them. Renderer is view-only.</p>
          <a class="mm-docs-link" href="https://markmap.js.org/docs/guide/options" target="_blank" rel="noreferrer">All options</a>
        </div>
      </div>
    </div>
    <button
      type="button"
      class="mm-btn mm-collapse"
      aria-label="隐藏工具栏"
      title="隐藏工具栏"
      :aria-controls="props.id"
      aria-expanded="true"
      @click="emit('collapse-toolbar')"
    >
      <svg class="mm-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" /></svg>
    </button>
  </div>
</template>

<style scoped>
.mm-editor-bar {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 24;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  width: calc(100% / var(--mm-bar-scale, 1));
  min-height: 40px;
  padding: 6px 10px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--vp-c-divider);
  background: color-mix(in srgb, var(--vp-c-bg-soft) 92%, transparent);
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-base);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
  transform: scale(var(--mm-bar-scale, 1));
  transform-origin: top left;
}
.mm-bar-group, .mm-bar-controls, .mm-menu {
  display: flex;
  align-items: center;
  gap: 6px;
}
.mm-bar-controls, .mm-bar-group { flex-wrap: wrap; }
.mm-bar-spacer { flex: 1 1 auto; }
.mm-menu { position: relative; }
.mm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  padding: 0 7px;
  box-sizing: border-box;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color .15s, color .15s, background-color .15s;
}
.mm-btn:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-text-1); }
.mm-btn[aria-expanded="true"] { border-color: var(--vp-c-brand-1); color: var(--vp-c-text-1); }
.mm-collapse { flex: none; width: 24px; padding: 0; }
.mm-btn:focus-visible, .mm-segmented button:focus-visible, .mm-menu-item:focus-visible, .mm-docs-link:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.mm-chevron { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.mm-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 2px;
  box-sizing: border-box;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
}
.mm-segmented button {
  height: 19px;
  padding: 0 7px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--vp-c-text-2);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .15s, color .15s;
}
.mm-segmented button:hover { color: var(--vp-c-text-1); background: var(--vp-c-default-soft); }
.mm-segmented button.is-active { background: var(--vp-button-brand-bg); color: var(--vp-button-brand-text); font-weight: 600; }
.mm-menu-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  min-width: 182px;
  padding: 6px;
  box-sizing: border-box;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-elv, var(--vp-c-bg));
  box-shadow: var(--vp-shadow-3);
}
.mm-export-panel { text-align: left; }
.mm-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-1);
  font: inherit;
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.mm-menu-item:hover { background: var(--vp-c-default-soft); }
.mm-item-icon { flex: none; width: 16px; height: 16px; fill: none; stroke: var(--vp-c-text-2); stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
.mm-options-panel { left: auto; right: 0; width: 300px; max-width: calc(100vw - 32px); padding: 12px; }
.mm-field { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 0 10px; color: var(--vp-c-text-2); font-weight: 400; }
.mm-field span { white-space: nowrap; }
.mm-field select, .mm-field input {
  height: 30px;
  min-width: 0;
  padding: 0 8px;
  box-sizing: border-box;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font: inherit;
}
.mm-field select { width: 164px; }
.mm-field input { width: 94px; }
.mm-field select:focus, .mm-field input:focus { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; border-color: transparent; }
.mm-divider { height: 1px; margin: 2px 0 9px; background: var(--vp-c-divider); }
.mm-hint { margin: 0 0 8px; color: var(--vp-c-text-3); font-size: 11px; font-weight: 400; line-height: 1.55; }
.mm-docs-link { color: var(--vp-c-brand-1); font-size: 12px; text-decoration: none; }
.mm-docs-link:hover { text-decoration: underline; }
@media (max-width: 640px) {
  .mm-bar-spacer { display: none; }
  .mm-bar-controls { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .mm-btn, .mm-segmented button { transition: none; }
}
</style>
