// Python Tutor 轨迹的自动生成（Vite 插件，dev 与 build 都生效，不依赖 package.json 脚本）。
// 轨迹文件是生成物，放在 docs/.vitepress/cache/（已被 .gitignore 忽略）：
// 配置解析时全量生成一次，之后 dev 下改动含 tutor 围栏的 .md 再生成一次。
// 改动围栏后仍需刷新页面——轨迹是 ?url 静态资源，HMR 不保证替换浏览器里的那份。

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'

const SCRIPT = 'docs/.vitepress/theme/components/pytutor/generate-pytutor-traces.py'
const TRACES = 'docs/.vitepress/cache/pytutor-traces.json'
const FENCE_RE = /```(?:py|python)\s+tutor/

/** 从 cwd 向上找到含生成脚本的仓库根，避免从 docs/ 里启动时找不到脚本。 */
function findRoot(start: string): string {
  let dir = resolve(start)
  for (let i = 0; i < 6; i++) {
    if (existsSync(resolve(dir, SCRIPT))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return resolve(start)
}

const ROOT = findRoot(process.cwd())
const SRC_DIR = resolve(ROOT, 'docs/src') + sep
const TRACES_PATH = resolve(ROOT, TRACES)

function generate(reason: string, required: boolean): void {
  try {
    const out = execFileSync('python3', [resolve(ROOT, SCRIPT)], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    })
    const summary = out.trim().split('\n').pop() ?? ''
    console.log(`[pytutor] ${reason} → ${summary}`)
  } catch (err) {
    const e = err as { message?: string; stderr?: string }
    const detail = String(e.stderr || e.message || '').trim().split('\n').pop() ?? ''
    console.warn(`[pytutor] 轨迹生成失败（${reason}）：${detail}`)
    if (required && !existsSync(TRACES_PATH)) {
      // 兜底：没有轨迹文件时组件的静态 import 会解析失败，写空表让页面退回官方 iframe。
      mkdirSync(dirname(TRACES_PATH), { recursive: true })
      writeFileSync(TRACES_PATH, '{}', 'utf8')
      console.warn('[pytutor] 已写入空轨迹表，组件会退回官方 pythontutor.com iframe')
    }
  }
}

export function pytutorRegenPlugin() {
  return {
    name: 'pytutor-regen',
    configResolved() {
      // dev 启动与 build 都会走到这里：先全量生成一次。
      generate('启动/构建', true)
    },
    watchChange(id: string) {
      if (!id.endsWith('.md') || !id.startsWith(SRC_DIR)) return
      if (!existsSync(id)) return // 文件被删除：残留轨迹不会被任何围栏引用
      let src = ''
      try {
        src = readFileSync(id, 'utf8')
      } catch {
        return
      }
      if (!FENCE_RE.test(src)) return // 页面里没有 tutor 围栏，不用重跑
      generate(id.startsWith(ROOT + sep) ? id.slice(ROOT.length + 1) : id, false)
    }
  }
}
