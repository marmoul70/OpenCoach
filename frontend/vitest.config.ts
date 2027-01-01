import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Configuration des tests, séparée de vite.config.ts pour ne pas
// charger Tailwind ni le proxy de développement.
export default defineConfig({
  plugins: [react()],

  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    setupFiles: ['src/test/setup.ts'],
  },
})
