/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Node 25+ ships a global localStorage that is undefined without --localstorage-file
// and shadows jsdom's storage in tests, so turn it off for test workers.
const nodeVersion = (globalThis as { process?: { versions: { node: string } } }).process?.versions.node ?? '0'
const nodeMajor = Number(nodeVersion.split('.')[0])
const testExecArgv = nodeMajor >= 25 ? ['--no-experimental-webstorage'] : []

export default defineConfig(({ mode, command, isPreview }) => {
  const envDir = decodeURIComponent(new URL('.', import.meta.url).pathname)
  const env = loadEnv(mode, envDir, ['VITE_', 'FRONTEND_'])
  const host = env.FRONTEND_BIND_ADDRESS
  const portKey = isPreview ? 'FRONTEND_PREVIEW_PORT' : 'FRONTEND_PORT'
  const port = env[portKey] ? Number(env[portKey]) : undefined
  if (command === 'serve' && mode !== 'test') {
    if (!host) throw new Error('Set FRONTEND_BIND_ADDRESS in .env')
    if (!port || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Set ${portKey} to a valid port in .env`)
    }
    if ((env.VITE_API_BASE_URL || '/api') === '/api' && !env.VITE_API_PROXY_TARGET) {
      throw new Error('Set VITE_API_PROXY_TARGET in .env when using the /api proxy')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    test: { poolOptions: { forks: { execArgv: testExecArgv }, threads: { execArgv: testExecArgv } } },
    server: {
      host,
      port: isPreview ? undefined : port,
      proxy: env.VITE_API_PROXY_TARGET
        ? { '/api': { target: env.VITE_API_PROXY_TARGET, rewrite: path => path.replace(/^\/api/, '') } }
        : undefined,
    },
    preview: { host, port: isPreview ? port : undefined },
  }
})
