import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'wxt'

/**
 * Identidade do bh.json empacotado ("feed_version|geradoEm"), para o service worker saber se o
 * recorte salvo ainda vale sem abrir o arquivo inteiro (utils/versao-dados.ts).
 */
function versaoDosDados(): string {
  try {
    const caminho = new URL('./public/dados/bh.json', import.meta.url)
    const { versao, geradoEm } = JSON.parse(readFileSync(caminho, 'utf8')) as {
      versao: string
      geradoEm: string
    }
    return `${versao}|${geradoEm}`
  } catch {
    return 'desconhecida'
  }
}

// Referência: https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
    define: { VERSAO_DADOS_EMPACOTADOS: JSON.stringify(versaoDosDados()) },
  }),
  manifest: {
    name: 'Uai, Cadê o Busão?',
    description: 'Os minutos até o seu ônibus chegar ao ponto, direto no ícone. Feito para BH.',
    permissions: ['storage', 'alarms'],
    host_permissions: ['https://temporeal.pbh.gov.br/*'],
    // Ícones em public/icon/ (fontes em marca/icones/). O de 24 px é só da barra, para telas em 150%.
    action: {
      default_icon: { 16: 'icon/16.png', 24: 'icon/24.png', 32: 'icon/32.png' },
    },
  },
  hooks: {
    // O WXT acharia o 24.png em public/icon/ e o juntaria aos `icons`; lá ficam só 16, 32, 48 e 128.
    'build:manifestGenerated': (_wxt, manifest) => {
      manifest.icons = { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' }
    },
  },
  // O .zip do GitHub Releases: sem source maps e sem o zip de código-fonte.
  zip: {
    artifactTemplate: 'cade-o-busao-v{{version}}.zip',
    exclude: ['**/*.map'],
    zipSources: false,
  },
})
