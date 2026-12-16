import { defineConfig } from 'vitepress'
import { markmapPlugin } from './plugins/markmap'
import { buildMarkmapRuntime } from '../../scripts/build-markmap-runtime.mjs'

// 运行时导出依赖生成的 bundle。由 VitePress 加载配置时统一生成，开发与构建共用。
await buildMarkmapRuntime()

// GitHub Pages 项目站点部署在 /cnotes/ 子路径下；本地开发仍使用根路径。
const githubPages = process.env.GITHUB_PAGES === 'true'

// https://vitepress.dev/reference/site-config
export default defineConfig({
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
      { text: 'Examples', link: '/markdown-examples' },
      { text: 'Markmap', link: '/markmap-examples' }
    ],

    sidebar: [
      {
        text: 'Examples',
        items: [
          { text: 'Markdown Examples', link: '/markdown-examples' },
          { text: 'Runtime API Examples', link: '/api-examples' },
          { text: 'Markmap 示例', link: '/markmap-examples' }
        ]
      }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/vuejs/vitepress' }
    ]
  }
})
