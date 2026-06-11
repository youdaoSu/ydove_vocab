import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// GitHub Pages 部署时仓库名作为 base
// 本地开发时为 '/'，GitHub Pages 为 '/ydove_vocab/'
const base = process.env.VITE_BASE || '/'

export default defineConfig({
  plugins: [vue()],
  base,
  optimizeDeps: {
    include: ['pdfjs-dist'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
})
