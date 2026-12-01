// Regras puras do acompanhamento: quando consultar, o que mostrar no ícone e quando avisar.
import type { Chegada, MemoriaEta } from './eta'
import type { ResultadoFeed } from './feed'
import { lerHoraMinuto, minutosDoDia } from './horario'
import { PARAMETROS_ETA } from './parametros'

const MINUTO_MS = 60_000
export const ANTES_DO_HABITUAL_MIN = 30
export const DEPOIS_DO_HABITUAL_MIN = 60
export const DURACAO_MANUAL_MS = 30 * MINUTO_MS
/** Avisa quando o ônibus está a (caminhada + isto) minutos. */
export const FOLGA_AVISO_MIN = 2

// ---------- Quando acompanhar ----------

export type Acompanhamento = { ativo: false } | { ativo: true; motivo: 'habitual' | 'manual'; ate: number }

/**
 * Acompanha no horário habitual (30 min antes até 1 h depois) ou até o fim do "acompanhar agora".
 * `habitualParadoAte`: a pessoa apertou "parar" na janela habitual; ela só volta na próxima.
 */
export function decidirAcompanhamento(
  horarioHabitual: string | null,
  manual: { ate: number | null; habitualParadoAte: number | null },
  agora: number,
): Acompanhamento {
  const fimManual = manual.ate !== null && manual.ate > agora ? manual.ate : null
  const paradoHabitual = manual.habitualParadoAte !== null && manual.habitualParadoAte > agora
  const fimHabitual = paradoHabitual ? null : fimDaJanelaHabitual(horarioHabitual, agora)
  if (fimManual === null && fimHabitual === null) return { ativo: false }
  if (fimHabitual === null || (fimManual !== null && fimManual >= fimHabitual)) {
    return { ativo: true, motivo: 'manual', ate: fimManual as number }
  }
  return { ativo: true, motivo: 'habitual', ate: fimHabitual }
}

/** O estado do acompanhamento guardado (o mesmo de EstadoManual, sem depender do armazenamento). */
export interface EstadoDoManual {
  ate: number | null
  alvo: Alvo | null
  habitualParadoAte: number | null
}

/**
 * Abrir o popup liga o acompanhamento por 1 h, ou estende para agora + 1 h se já estava ligado
 * (mantendo o ônibus seguido). Desfaz um "parar" anterior: abrir de novo é querer acompanhar.
 */
export function aoAbrirPopup(estado: EstadoDoManual, agora: number): EstadoDoManual {
  const ligado = estado.ate !== null && estado.ate > agora
  return { ate: agora + DURACAO_MANUAL_MS, alvo: ligado ? estado.alvo : null, habitualParadoAte: null }
}

/** "parar": desliga o manual e a janela habitual em curso (até o fim dela). */
export function aoParar(acompanhamento: Acompanhamento): EstadoDoManual {
  return { ate: null, alvo: null, habitualParadoAte: acompanhamento.ativo ? acompanhamento.ate : null }
}

function fimDaJanelaHabitual(horario: string | null, agora: number): number | null {
  const alvo = horario ? lerHoraMinuto(horario) : null
  if (alvo === null) return null
  const duracao = ANTES_DO_HABITUAL_MIN + DEPOIS_DO_HABITUAL_MIN
  const desdeInicio = (((minutosDoDia(agora) - (alvo - ANTES_DO_HABITUAL_MIN)) % 1440) + 1440) % 1440
  if (desdeInicio >= duracao) return null
  return agora - (agora % MINUTO_MS) + (duracao - desdeInicio) * MINUTO_MS
}

/** Próximo começo da janela habitual (para o alarme de despertar), ou null sem horário. */
export function proximoInicioHabitual(horario: string | null, agora: number): number | null {
  const alvo = horario ? lerHoraMinuto(horario) : null
  if (alvo === null) return null
  const faltam = (((alvo - ANTES_DO_HABITUAL_MIN - minutosDoDia(agora)) % 1440) + 1440) % 1440 || 1440
  return agora - (agora % MINUTO_MS) + faltam * MINUTO_MS
}

export interface Alvo {
  veiculo: string
  segundos: number
  /** padrão e índice do ponto em que o ônibus seguido foi visto */
  padraoId: string
  indice: number
  /** última vez que apareceu na lista */
  vistoEm: number
}

/**
 * Segue o ônibus mais próximo enquanto acompanha. "Passou" vem só da regra híbrida (memória do
 * veículo, caso 1.2). Se ele some sem ter passado, continua sendo seguido por até 3 min e, depois
 * de 60 s sumido, fica "sem sinal". Passado esse prazo, segue o próximo da lista.
 */
export function atualizarAlvo(
  alvo: Alvo | null,
  chegadas: readonly Chegada[],
  memoria: MemoriaEta,
  agora: number,
): { alvo: Alvo | null; passou: boolean; semSinal: boolean } {
  const seguir = (c: Chegada): Alvo => ({
    veiculo: c.veiculo,
    segundos: c.segundos,
    padraoId: c.padraoId,
    indice: c.indice,
    vistoEm: agora,
  })
  const mesmo = alvo ? chegadas.find((c) => c.veiculo === alvo.veiculo) : undefined
  if (mesmo) return { alvo: seguir(mesmo), passou: false, semSinal: false }
  if (alvo) {
    const v = memoria.veiculos[alvo.veiculo]
    if (v && v.padraoId === alvo.padraoId && v.passou.includes(alvo.indice)) {
      return { alvo: null, passou: true, semSinal: false }
    }
    const sumido = agora - (alvo.vistoEm ?? agora)
    if (sumido <= PARAMETROS_ETA.alvoSumidoMaxMs) {
      return { alvo, passou: false, semSinal: sumido > PARAMETROS_ETA.alvoSemSinalMs }
    }
  }
  const primeiro = chegadas[0]
  return { alvo: primeiro ? seguir(primeiro) : null, passou: false, semSinal: false }
}

// ---------- O que mostrar ----------

export type Situacao =
  | { tipo: 'chegadas'; chegadas: Chegada[] }
  | { tipo: 'nenhum-a-caminho' }
  | { tipo: 'sem-sinal' }
  | { tipo: 'fora-do-ar'; detalhe: string }
  | { tipo: 'fora-de-operacao' }

export function classificarSituacao(feed: ResultadoFeed, chegadas: Chegada[]): Situacao {
  if (!feed.ok) return { tipo: 'fora-do-ar', detalhe: feed.detalhe }
  if (chegadas.length > 0) return { tipo: 'chegadas', chegadas }
  if (feed.daLinha === 0) return { tipo: 'fora-de-operacao' }
  if (feed.leituras.length === 0 && feed.semSinal > 0) return { tipo: 'sem-sinal' }
  return { tipo: 'nenhum-a-caminho' }
}

export const minutosAte = (segundos: number): number => Math.max(0, Math.round(segundos / 60))

/** Ônibus do badge: o primeiro que não está parado no terminal; o do terminal só se for o único (2.1). */
export function chegadaDoBadge(chegadas: readonly Chegada[]): Chegada | undefined {
  return chegadas.find((c) => c.situacao !== 'no-terminal') ?? chegadas[0]
}

/**
 * Texto do badge: "4", "12", "já" (< 1 min ou no ponto), "?" em erro ou sem sinal, "–" sem
 * ônibus, vazio fora de operação.
 */
export function textoBadge(situacao: Situacao): string {
  switch (situacao.tipo) {
    case 'chegadas': {
      const chegada = chegadaDoBadge(situacao.chegadas)
      if (!chegada) return '–'
      return chegada.segundos < 60 || chegada.situacao === 'no-ponto'
        ? 'já'
        : String(minutosAte(chegada.segundos))
    }
    case 'fora-do-ar':
    case 'sem-sinal':
      return '?'
    case 'nenhum-a-caminho':
      return '–'
    case 'fora-de-operacao':
      return ''
  }
}

/** Âmbar do letreiro; cinza da frota com "?" quando o feed cai ou não há sinal (PLANO §4). */
export function coresDoBadge(situacao: Situacao): { fundo: string; texto: string } {
  return situacao.tipo === 'fora-do-ar' || situacao.tipo === 'sem-sinal'
    ? { fundo: '#A7A59D', texto: '#12263F' }
    : { fundo: '#FFB020', texto: '#12263F' }
}

/** Quando sair para pegar o ônibus que chega em `segundos`. */
export function horaDeSair(segundos: number, caminhadaMin: number, agora: number): number {
  return agora + (segundos - caminhadaMin * 60) * 1000
}

// ---------- Quando avisar ----------

/** Registro de quem já foi avisado: veículo → instante do aviso. */
export type Notificados = Record<string, number>
const VALIDADE_AVISO_MS = 90 * MINUTO_MS

/**
 * Um aviso por ônibus, só para quem está a caminho, antes da zona de chegada e não passou (1.5),
 * quando segundos × 0,85 ≤ caminhada + 2 min (margem do §2).
 */
export function quemNotificar(
  chegadas: readonly Chegada[],
  caminhadaMin: number,
  notificados: Notificados,
): Chegada[] {
  const limite = (caminhadaMin + FOLGA_AVISO_MIN) * 60
  return chegadas.filter(
    (c) =>
      c.avisavel && c.segundos * PARAMETROS_ETA.margemAviso <= limite && notificados[c.veiculo] === undefined,
  )
}

export function podarNotificados(notificados: Notificados, agora: number): Notificados {
  return Object.fromEntries(
    Object.entries(notificados).filter(([, quando]) => agora - quando < VALIDADE_AVISO_MS),
  )
}

export function textoNotificacao(linha: string, segundos: number): string {
  return segundos < 60
    ? `Linha ${linha} está chegando. Hora de sair!`
    : `Linha ${linha} chega em ${minutosAte(segundos)} min. Hora de sair!`
}

/** O primeiro ônibus que ainda dá para pegar a pé, ou null se nenhum dá. */
export function onibusParaSair(chegadas: readonly Chegada[], caminhadaMin: number): Chegada | null {
  return chegadas.find((c) => c.segundos >= caminhadaMin * 60) ?? null
}

export type Pose = 'esperando' | 'chegando' | 'correndo' | 'dormindo' | 'confuso'

export function poseDoMascote(situacao: Situacao | null, caminhadaMin: number): Pose {
  if (!situacao) return 'esperando'
  switch (situacao.tipo) {
    case 'chegadas':
      return quemNotificar(situacao.chegadas, caminhadaMin, {}).length > 0 ? 'correndo' : 'chegando'
    case 'nenhum-a-caminho':
      return 'esperando'
    case 'fora-de-operacao':
      return 'dormindo'
    case 'sem-sinal':
    case 'fora-do-ar':
      return 'confuso'
  }
}
