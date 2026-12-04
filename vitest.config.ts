import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Pure logic from src/domain only — the rest of tests/ belongs to Playwright.
    include: ['tests/unit/**/*.test.ts'],
  },
})
