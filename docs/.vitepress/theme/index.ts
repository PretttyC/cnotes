import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { defineAsyncComponent } from 'vue'
import MarkmapBlock from './components/markmap/MarkmapBlock.vue'
import './components/markmap/markmap.css'

// 环境图组件体积较大且只在含 ```py tutor 的页面用到，按需异步加载。
const PythonTutorBlock = defineAsyncComponent(
  () => import('./components/pytutor/PythonTutorBlock.vue'),
)

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('MarkmapBlock', MarkmapBlock)
    app.component('PythonTutorBlock', PythonTutorBlock)
  }
} satisfies Theme
