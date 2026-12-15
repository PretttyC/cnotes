import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outfile = path.join(root, 'docs/.vitepress/generated/markmap-runtime.js')

let buildPromise

export function buildMarkmapRuntime() {
  buildPromise ??= (async () => {
    await mkdir(path.dirname(outfile), { recursive: true })
    await build({
      entryPoints: [path.join(root, 'docs/.vitepress/theme/components/markmap/markmap-export-runtime.ts')],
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
