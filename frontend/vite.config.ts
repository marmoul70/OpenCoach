import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { contentSecurityPolicy } from './vite-plugins/csp.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],

  server: {
    proxy: {
      '/api': {
        // Serveur d'essai sur une copie de base : OPENCOACH_API_TARGET=http://127.0.0.1:8011
        target: process.env.OPENCOACH_API_TARGET ?? 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
