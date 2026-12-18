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

// 每次部署一個版本號：網頁裡寫一份、另外輸出 /version.json。
// 客人分頁開著沒重新整理時，切回來會比對兩邊，網站更新過就自動重新整理（見 versionCheck.ts）
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
const BUILD_ID = env.VERCEL_GIT_COMMIT_SHA || String(Date.now())
const versionFile = (): Plugin => ({
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [woff2Only(), react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
})
