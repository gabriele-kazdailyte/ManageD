import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/**/*.test.*', 'src/main.tsx'],
      reporter: ['text', 'html', 'cobertura', 'json-summary'],
      thresholds: { lines: 80, branches: 80 },
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:5093',
      // SignalR negotiates over HTTP and then upgrades to a WebSocket, so the proxy needs ws: true.
      '/hubs': { target: 'http://localhost:5093', ws: true },
    },
  },
})
