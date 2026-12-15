import type { MarkdownRenderer } from 'vitepress'

const LENGTH_RE = /^(\d+(?:\.\d+)?)(px|%|vh|vw|rem|em)?$/i

function normalizeLength(value: string | undefined): string | undefined {
  const match = value?.trim().match(LENGTH_RE)
  if (!match || Number(match[1]) <= 0) return
  return `${match[1]}${match[2]?.toLowerCase() ?? 'px'}`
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
 * Values accept px, %, vh, vw, rem, and em; unitless values mean px.
 */
export function markmapPlugin(md: MarkdownRenderer): void {
  const defaultFence = md.renderer.rules.fence
  if (!defaultFence) return

  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    if (token.type === 'fence' && token.info.trim().split(/\s+/)[0] === 'markmap') {
      const source = Buffer.from(token.content, 'utf8').toString('base64')
      const size = Object.fromEntries(token.info.trim().split(/\s+/).slice(1).flatMap((part) => {
        const [key, value] = part.split('=', 2)
        const length = normalizeLength(value)
        return (key === 'height' || key === 'width') && length ? [[key, length]] : []
      }))
      const height = size.height ? ` height="${size.height}"` : ''
      const width = size.width ? ` width="${size.width}"` : ''
      return `<MarkmapBlock source="${source}"${height}${width} />\n`
    }
    return defaultFence(tokens, idx, options, env, self)
  }
}
