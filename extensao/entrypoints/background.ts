import { browser } from 'wxt/browser'
import { configuracao, estadoManual } from '@/utils/armazenamento'
import { ALARME_ACOMPANHAR, ALARME_DESPERTAR, executarCiclo, sincronizarAlarmes } from '@/utils/ciclo'

// Service worker fino: as regras ficam em utils/ (regras.ts, eta.ts, feed.ts).
export default defineBackground(() => {
  browser.alarms.onAlarm.addListener((alarme) => {
    if (alarme.name === ALARME_ACOMPANHAR || alarme.name === ALARME_DESPERTAR) void executarCiclo()
  })

  // Configuração ou "acompanhar agora" mudou no popup: religa ou desliga os alarmes.
  configuracao.watch(() => void sincronizarAlarmes())
  estadoManual.watch((novo, antigo) => {
    if (novo.ate !== antigo.ate) void sincronizarAlarmes()
  })

  browser.runtime.onStartup.addListener(() => void sincronizarAlarmes())
  browser.runtime.onInstalled.addListener(() => void sincronizarAlarmes())
})
