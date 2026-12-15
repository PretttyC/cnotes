import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import MarkmapBlock from './components/markmap/MarkmapBlock.vue'
import './components/markmap/markmap.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('MarkmapBlock', MarkmapBlock)
  }
} satisfies Theme
