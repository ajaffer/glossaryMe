import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

// Test files follow the rule: `*_test.ts` under `__tests__` / `tests` dirs.
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  test: {
    include: ['**/__tests__/**/*_test.ts', '**/tests/**/*_test.ts'],
    environment: 'node',
  },
})
