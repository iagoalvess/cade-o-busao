import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'

// Referência: https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'Uai, Cadê o Busão?',
    description: 'Os minutos até o seu ônibus chegar ao ponto, direto no ícone. Feito para BH.',
    permissions: ['storage', 'alarms', 'notifications'],
    host_permissions: ['https://temporeal.pbh.gov.br/*'],
  },
})
