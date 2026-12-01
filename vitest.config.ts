import { defineConfig } from 'vitest/config'

// Cada pacote roda com a própria configuração (a extensão usa o plugin do WXT).
export default defineConfig({
  test: {
    projects: ['extensao', 'site', 'dados'],
    passWithNoTests: true,
  },
})
