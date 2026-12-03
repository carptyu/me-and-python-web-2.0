import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// 自架字型（@fontsource）的 CSS 每個字型片段都附了 .woff 備援，現代瀏覽器都支援 woff2 用不到；
// 拿掉可讓 CSS 小一截、也少打包幾百個檔案
const woff2Only = (): Plugin => ({
  name: 'fontsource-woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('@fontsource') || !id.endsWith('.css')) return
    return code.replace(/,\s*url\([^)]+\.woff\)\s*format\('woff'\)/g, '')
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [woff2Only(), react()],
})
