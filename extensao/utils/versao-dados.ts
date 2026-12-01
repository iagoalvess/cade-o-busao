// Identidade do bh.json empacotado, gravada no build pelo wxt.config.ts (define VERSAO_DADOS_EMPACOTADOS).
// É "feed_version|geradoEm": muda a cada geração do bh.json, mesmo com o mesmo GTFS (ex.: calibração nova).
declare const VERSAO_DADOS_EMPACOTADOS: string | undefined

export const VERSAO_DADOS: string =
  typeof VERSAO_DADOS_EMPACOTADOS === 'string' ? VERSAO_DADOS_EMPACOTADOS : 'desconhecida'
