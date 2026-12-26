import { readFileSync } from 'node:fs'
import { parse as parseYaml } from 'yaml'
import type { MarkdownRenderer } from 'vitepress'

const LENGTH_RE = /^(\d+(?:\.\d+)?)(px|%|vh|vw|rem|em)?$/i

type BlockSize = { height?: string; width?: string }

function normalizeLength(value: string | undefined): string | undefined {
  const match = value?.trim().match(LENGTH_RE)
  if (!match || Number(match[1]) <= 0) return
  return `${match[1]}${match[2]?.toLowerCase() ?? 'px'}`
}

/**
 * Read the global default display size from the `size:` section of markmap.yaml
 * at build time, so every ```markmap block gets it without repeating the values
 * in each fence info string.
 */
function readDefaultSize(): BlockSize {
  try {
    const raw = readFileSync(new URL('./markmap.yaml', import.meta.url), 'utf8')
    const config = parseYaml(raw) as { size?: Record<string, unknown> } | null
    const size = config?.size
    if (!size || typeof size !== 'object') return {}
    const read = (value: unknown): string | undefined =>
      typeof value === 'string' || typeof value === 'number' ? normalizeLength(String(value)) : undefined
    return { height: read(size.height), width: read(size.width) }
  } catch (error) {
    console.warn('[markmap] 读取 markmap.yaml 的 size 默认尺寸失败，已忽略：', error)
    return {}
  }
}

/**
 * Turn ```markmap fenced blocks into <MarkmapBlock> components.
 *
 * The fence body is base64-encoded so arbitrary Markdown (quotes, newlines,
 * non-ASCII text) survives the trip through an HTML attribute untouched.
 * Decoding and rendering happen in the browser inside MarkmapBlock.vue.
 *
 * Project extension (not part of upstream Markmap): optional width=... and
 * height=... pairs may follow `markmap` in the fence info string to set the
 * initial on-page display size for that block, for example:
 *
 *   ```markmap height=360 width=720
 *   # My map
 *   ```
 *
 * Values accept px, %, vh, vw, rem, and em; unitless values mean px. A block
 * that omits height= or width= falls back to the `size:` defaults in
 * markmap.yaml.
 */
export function markmapPlugin(md: MarkdownRenderer): void {
  const defaultFence = md.renderer.rules.fence
  if (!defaultFence) return

  const defaultSize = readDefaultSize()

  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    if (token.type === 'fence' && token.info.trim().split(/\s+/)[0] === 'markmap') {
      const source = Buffer.from(token.content, 'utf8').toString('base64')
      const size = Object.fromEntries(token.info.trim().split(/\s+/).slice(1).flatMap((part) => {
        const [key, value] = part.split('=', 2)
        const length = normalizeLength(value)
        return (key === 'height' || key === 'width') && length ? [[key, length]] : []
      })) as BlockSize
      const height = size.height ?? defaultSize.height
      const width = size.width ?? defaultSize.width
      return `<MarkmapBlock source="${source}"${height ? ` height="${height}"` : ''}${width ? ` width="${width}"` : ''} />\n`
    }
    return defaultFence(tokens, idx, options, env, self)
  }
}
