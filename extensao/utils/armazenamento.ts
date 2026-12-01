// O que a extensão guarda. Configuração no local (fica); o resto no session (some ao fechar o navegador).
import { storage } from 'wxt/utils/storage'
import { montarRecorte, type Recorte } from './dados'
import type { MemoriaEta } from './eta'
import type { EstadoDoManual, Situacao } from './regras'
import type { DadosBH } from './tipos-dados'
import { VERSAO_DADOS } from './versao-dados'

export interface Configuracao {
  pontoId: string
  /** todos os padrões (sublinhas) da linha e sentido escolhidos que passam no ponto */
  padraoIds: string[]
  /** minutos a pé até o ponto */
  caminhadaMin: number
  /** "HH:MM" ou null */
  horarioHabitual: string | null
}

export const CAMINHADA_PADRAO_MIN = 5

/** Estado do acompanhamento: o "acompanhar" de 1 h que o popup liga e o "parar". */
export type EstadoManual = EstadoDoManual

export interface UltimaConsulta {
  instante: number
  situacao: Situacao
  /** o ônibus seguido sumiu sem passar há mais de 60 s: a última previsão dele, em segundos */
  alvoSemSinal?: { segundos: number }
}

/** Versão 1 (até 01/12/2026) guardava um padrão só. */
interface ConfiguracaoV1 extends Omit<Configuracao, 'padraoIds'> {
  padraoId: string
}

/** v1 → v2: o padrão único vira uma lista de 1. Aceita também o que já está no formato novo. */
export function migrarConfiguracaoV1(antiga: ConfiguracaoV1 | Configuracao | null): Configuracao | null {
  if (!antiga) return null
  if ('padraoIds' in antiga && Array.isArray(antiga.padraoIds)) return antiga
  const { padraoId, ...resto } = antiga as ConfiguracaoV1
  return typeof padraoId === 'string' ? { ...resto, padraoIds: [padraoId] } : null
}

// Os valores iniciais ficam em constantes à parte: o leitor de exports do WXT (auto-import) toma as
// chaves de um objeto literal em várias linhas logo depois de "export const" por exports.
const MANUAL_PARADO: EstadoManual = { ate: null, alvo: null, habitualParadoAte: null }
const MEMORIA_VAZIA: MemoriaEta = { veiculos: {}, eventos: {} }

export const configuracao = storage.defineItem<Configuracao | null>('local:configuracao', {
  fallback: null,
  version: 2,
  migrations: { 2: migrarConfiguracaoV1 },
})
export const estadoManual = storage.defineItem<EstadoManual>('session:manual', { fallback: MANUAL_PARADO })
/** Memória do D30 (veículos, cruzamentos, "passou" e tempos de trecho), podada em 30 min. */
export const memoriaEta = storage.defineItem<MemoriaEta>('session:memoria-eta', { fallback: MEMORIA_VAZIA })
/** Total de linhas das últimas respostas boas do feed (para descartar resposta parcial). */
export const totaisFeed = storage.defineItem<number[]>('session:totais-feed', { fallback: [] })
// O antigo 'session:notificados' (avisos, removidos em 01/12/2026) não é mais lido; some ao fechar o navegador.
export const ultimaConsulta = storage.defineItem<UltimaConsulta | null>('session:ultima-consulta', {
  fallback: null,
})
/** O pedaço do bh.json da linha escolhida (dados.ts, Recorte), gravado junto com a configuração. */
export const recorte = storage.defineItem<Recorte | null>('local:recorte', { fallback: null })

/** Salva a configuração e, no mesmo momento, o recorte dos dados que ela usa. */
export async function salvarConfiguracao(
  nova: Configuracao,
  dados: DadosBH,
  versao = VERSAO_DADOS,
): Promise<void> {
  await Promise.all([configuracao.setValue(nova), recorte.setValue(montarRecorte(dados, nova, versao))])
}
