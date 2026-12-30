import { defineConfig } from 'vitepress'
import { markmapPlugin } from './theme/components/markmap/markmap'
import { buildMarkmapRuntime } from './theme/components/markmap/build-markmap-runtime.mjs'
import { pytutorFencePlugin } from './theme/components/pytutor/pytutor-fence'
import { pytutorRegenPlugin } from './theme/components/pytutor/regen-plugin'

// 运行时导出依赖生成的 bundle。由 VitePress 加载配置时统一生成，开发与构建共用。
await buildMarkmapRuntime()

// GitHub Pages 项目站点部署在 /cnotes/ 子路径下；本地开发仍使用根路径。
const githubPages = process.env.GITHUB_PAGES === 'true'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  // 站点源目录（各页面 .md 所在目录），相对 docs/；.vitepress 仍在 docs/ 下。
  srcDir: 'src',
  base: githubPages ? '/cnotes/' : '/',
  title: "cnotes",
  description: "A VitePress Site",
  markdown: {
    config(md) {
      markmapPlugin(md)
      pytutorFencePlugin(md)
    }
  },
  vite: {
    // 轨迹生成由插件接管：dev 启动与 build 各生成一次，dev 下改动含 tutor 围栏的 .md 再生成一次。
    plugins: [pytutorRegenPlugin()]
  },
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    nav: [
      { text: 'Home', link: '/' },
      { text: 'composing-programs-3ed', link: '/composing-programs-3ed' }
    ],

    sidebar: [
      { text: '第三版前言', link: '/composing-programs-3ed' },
      {
        text: '第一章：函数',
        items: [
          { text: '编程要素', link: '/composing-programs-3ed/1/elements-of-programming' },
          { text: '函数定义', link: '/composing-programs-3ed/1/defining-functions' },
          { text: '设计函数', link: '/composing-programs-3ed/1/designing-functions' },
        ]
      },
      { text: 'Python Tutor 示例', link: '/pytutor-demo' }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/vuejs/vitepress' }
    ]
  }
})
