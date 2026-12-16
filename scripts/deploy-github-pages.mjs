import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(repoRoot, 'docs/.vitepress/dist')

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: repoRoot, stdio: 'inherit', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function capture(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: repoRoot, encoding: 'utf8', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) {
    process.stderr.write(result.stderr || '')
    process.exit(result.status ?? 1)
  }
  return result.stdout.trim()
}

// 以 /cnotes/ 为基路径构建，产物写入 docs/.vitepress/dist。
run('pnpm', ['docs:build'], { env: { ...process.env, GITHUB_PAGES: 'true' } })
if (!existsSync(join(distDir, 'index.html'))) throw new Error('VitePress 构建产物缺少 index.html')
// 关闭 Jekyll 处理，确保下划线开头的静态资源不被忽略。
writeFileSync(join(distDir, '.nojekyll'), '')

const tempDir = mkdtempSync(join(tmpdir(), 'cnotes-pages-'))
// 显式把 dist 当作工作树根目录，避免索引里出现 docs/.vitepress/dist 前缀。
const gitEnv = { ...process.env, GIT_INDEX_FILE: join(tempDir, 'index'), GIT_WORK_TREE: distDir }
try {
  // 用临时索引直接生成 gh-pages 提交，不改动当前分支与工作区。
  capture('git', ['read-tree', '--empty'], { env: gitEnv })
  capture('git', ['add', '-f', '-A', '--', '.'], { cwd: distDir, env: gitEnv })
  const tree = capture('git', ['write-tree'], { env: gitEnv })
  const commit = capture('git', ['commit-tree', tree, '-m', `deploy: publish GitHub Pages (${new Date().toISOString()})`], { env: gitEnv })
  run('git', ['push', '--force', 'origin', `${commit}:refs/heads/gh-pages`])
  process.stdout.write(`Published gh-pages ${commit}\n`)
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}
