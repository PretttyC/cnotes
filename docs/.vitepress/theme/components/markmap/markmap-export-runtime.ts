import '@markmap/element'
import type { MarkmapViewElement } from '@markmap/element'
import { resolveViewOptions } from '@markmap/view'
import { anchorCardsText, centerCardsLabels, createDomTextMeasurer } from './markmap-utils'

interface StandaloneMarkmapData {
  options?: Record<string, unknown>
  viewMarkdown?: string
}

function mount(): void {
  const script = document.querySelector<HTMLScriptElement>('#markmap-data')
  if (!script?.textContent) return

  let data: StandaloneMarkmapData
  try {
    data = JSON.parse(script.textContent) as StandaloneMarkmapData
  } catch {
    return
  }
  if (!data.viewMarkdown) return

  const { options } = resolveViewOptions({}, data.options ?? {})
  if (options.theme) options.theme = centerCardsLabels(options.theme)
  options.measurer = createDomTextMeasurer().measurer

  const view = document.createElement('markmap-view') as MarkmapViewElement
  view.toolbar = true
  view.options = options
  view.markdown = data.viewMarkdown
  document.body.append(view)
  if (view.mm) anchorCardsText(view.mm)
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mount, { once: true })
} else {
  mount()
}
