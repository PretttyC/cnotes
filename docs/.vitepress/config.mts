import { defineConfig } from 'vitepress'
import { markmapPlugin } from './theme/components/markmap/markmap'
import { buildMarkmapRuntime } from './theme/components/markmap/build-markmap-runtime.mjs'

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
    }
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
          { text: '1.1 入门', link: '/3ed/getting-started' },
          { text: '1.2 编程要素', link: '/3ed/elements-of-programming' },
          { text: '1.3 定义新函数', link: '/3ed/defining-new-functions' },
          { text: '1.4 设计函数', link: '/3ed/designing-functions' },
          { text: '1.5 控制', link: '/3ed/control' },
          { text: '1.6 高阶函数', link: '/3ed/higher-order-functions' },
          { text: '1.7 递归函数', link: '/3ed/recursive-functions' },
          { text: '函数参考', link: '/3ed/functions' },
        ]
      }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/vuejs/vitepress' }
    ]
  }
})
