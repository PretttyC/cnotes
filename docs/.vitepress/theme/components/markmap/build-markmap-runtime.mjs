import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// 脚本与 markmap 源码同目录：入口就在旁边，产物放在 .vitepress/cache/markmap 下（由构建自动生成，不入库）。
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const outfile = path.resolve(scriptDir, '../../../cache/markmap/markmap-runtime.js')

let buildPromise

export function buildMarkmapRuntime() {
  buildPromise ??= (async () => {
    await mkdir(path.dirname(outfile), { recursive: true })
    await build({
      entryPoints: [path.join(scriptDir, 'markmap-export-runtime.ts')],
      outfile,
      bundle: true,
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      minify: true,
      charset: 'utf8',
      legalComments: 'eof',
      logLevel: 'warning'
    })
  })().catch((error) => {
    buildPromise = undefined
    throw error
  })
  return buildPromise
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildMarkmapRuntime()
}
