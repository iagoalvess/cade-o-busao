import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

// O plugin do WXT dá aos testes os auto-imports e um `browser` falso (fake-browser).
export default defineConfig({
  plugins: [WxtVitest({ root: fileURLToPath(new URL('.', import.meta.url)) })],
})
