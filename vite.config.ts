import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode, command }) => {
  const envDir = decodeURIComponent(new URL('.', import.meta.url).pathname)
  const env = loadEnv(mode, envDir, 'VITE_')
  if (command === 'serve' && (env.VITE_API_BASE_URL || '/api') === '/api' && !env.VITE_API_PROXY_TARGET) {
    throw new Error('Set VITE_API_PROXY_TARGET in frontend/.env when using the /api proxy')
  }
  return {
    plugins: [react(), tailwindcss()],
    server: env.VITE_API_PROXY_TARGET ? { proxy: { '/api': { target: env.VITE_API_PROXY_TARGET, rewrite: path => path.replace(/^\/api/, '') } } } : undefined,
  }
})
