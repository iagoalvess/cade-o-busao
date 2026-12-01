// O que a extensão guarda. Configuração no local (fica); o resto no session (some ao fechar o navegador).
import { storage } from 'wxt/utils/storage'
import type { Historico } from './eta'
import type { Alvo, Notificados, Situacao } from './regras'

export interface Configuracao {
  pontoId: string
  padraoId: string
  /** minutos a pé até o ponto */
  caminhadaMin: number
  /** "HH:MM" ou null */
  horarioHabitual: string | null
}

export const CAMINHADA_PADRAO_MIN = 5

export interface EstadoManual {
  /** fim do "acompanhar agora" (epoch ms), ou null */
  ate: number | null
  /** ônibus que o "acompanhar agora" está seguindo */
  alvo: Alvo | null
  /** "parar" apertado na janela habitual: ignora o horário habitual até este instante */
  habitualParadoAte: number | null
}

export interface UltimaConsulta {
  instante: number
  situacao: Situacao
}

export const configuracao = storage.defineItem<Configuracao | null>('local:configuracao', { fallback: null })
export const estadoManual = storage.defineItem<EstadoManual>('session:manual', {
  fallback: { ate: null, alvo: null, habitualParadoAte: null },
})
export const historicoLeituras = storage.defineItem<Historico>('session:historico', { fallback: {} })
export const notificados = storage.defineItem<Notificados>('session:notificados', { fallback: {} })
export const ultimaConsulta = storage.defineItem<UltimaConsulta | null>('session:ultima-consulta', {
  fallback: null,
})
