// Conta do tempo até o ponto. PROVISÓRIA: o algoritmo definitivo sai do backtest (docs/algoritmo-eta.md).
// Para trocar, basta manter a assinatura de `estimarChegadas`.
import { cabeNoFiltro, type FiltroFeed, type LeituraOnibus } from './feed'
import { minutosDoDia } from './horario'
import type { Padrao, PerfilHorario } from './tipos-dados'

export const VELOCIDADE_RESERVA_MS = 15 / 3.6 // 15 km/h
export const MAXIMO_DE_CHEGADAS = 3
/** Janela do histórico usada na correção por atraso. */
const JANELA_HISTORICO_MS = 10 * 60_000
const INTERVALO_MINIMO_MS = 45_000
const AVANCO_MINIMO_M = 50
const RAZAO_MINIMA = 0.5
const RAZAO_MAXIMA = 3

export type Posicao = Pick<LeituraOnibus, 'veiculo' | 'distancia' | 'instante'>
export interface PosicaoAnterior {
  distancia: number
  instante: number
}
/** Leituras anteriores por veículo (NV), da mais antiga para a mais nova. */
export type Historico = Record<string, PosicaoAnterior[]>

export interface Chegada {
  veiculo: string
  /** segundos até o ponto, a partir de `agora` */
  segundos: number
  /** metros que faltam pela rota */
  metros: number
  /** de onde veio a velocidade */
  base: 'perfil' | 'reserva'
  /** se a razão de atraso do próprio ônibus foi aplicada */
  corrigido: boolean
}

/** Perfil cuja faixa contém o minuto (aceita faixa que passa da meia-noite, ex.: [1380, 1500]). */
export function perfilVigente(perfis: readonly PerfilHorario[], minuto: number): PerfilHorario | null {
  return (
    perfis.find(
      ({ faixa: [ini, fim] }) =>
        (minuto >= ini && minuto < fim) || (minuto + 1440 >= ini && minuto + 1440 < fim),
    ) ?? null
  )
}

/** Tempo programado (s) na posição `metros`, interpolado em `dist`. */
function tempoNaPosicao(dist: readonly number[], t: readonly number[], metros: number): number {
  const ultimo = dist.length - 1
  if (metros <= (dist[0] ?? 0)) return t[0] ?? 0
  if (metros >= (dist[ultimo] ?? 0)) return t[ultimo] ?? 0
  let i = 0
  while (i < ultimo - 1 && (dist[i + 1] ?? 0) < metros) i++
  const d0 = dist[i] ?? 0
  const d1 = dist[i + 1] ?? d0
  const t0 = t[i] ?? 0
  const t1 = t[i + 1] ?? t0
  return d1 === d0 ? t0 : t0 + ((metros - d0) / (d1 - d0)) * (t1 - t0)
}

/** Segundos para ir de `de` até `ate` (metros na rota). */
type TempoBase = (de: number, ate: number) => number

const tempoReserva: TempoBase = (de, ate) => (ate - de) / VELOCIDADE_RESERVA_MS

function tempoDoPerfil(padrao: Padrao, perfil: PerfilHorario): TempoBase {
  return (de, ate) => tempoNaPosicao(padrao.dist, perfil.t, ate) - tempoNaPosicao(padrao.dist, perfil.t, de)
}

/** Razão (tempo real ÷ tempo base) no trecho recente do ônibus, ou null se não há leitura útil. */
function razaoDeAtraso(
  atual: Posicao,
  anteriores: readonly PosicaoAnterior[] | undefined,
  base: TempoBase,
): number | null {
  const referencia = anteriores?.find(
    (a) =>
      atual.instante - a.instante >= INTERVALO_MINIMO_MS &&
      atual.instante - a.instante <= JANELA_HISTORICO_MS &&
      atual.distancia - a.distancia >= AVANCO_MINIMO_M,
  )
  if (!referencia) return null
  const previsto = base(referencia.distancia, atual.distancia)
  if (previsto <= 0) return null
  const real = (atual.instante - referencia.instante) / 1000
  return Math.min(RAZAO_MAXIMA, Math.max(RAZAO_MINIMA, real / previsto))
}

/**
 * Próximos ônibus até o ponto `indicePonto` do padrão, do mais perto ao mais longe (no máximo 3).
 * 1. só conta quem ainda não passou: dist[ponto] − DT > 0;
 * 2. tempo = diferença dos tempos programados do perfil da faixa horária atual, entre a posição
 *    do ônibus (interpolada em `dist`) e o ponto; sem perfil válido, 15 km/h;
 * 3. multiplicado pela razão de atraso recente do próprio ônibus, se houver histórico;
 * 4. descontado o tempo desde a leitura (HR) até agora.
 */
export function estimarChegadas(
  padrao: Padrao,
  indicePonto: number,
  leiturasAtuais: readonly Posicao[],
  historico: Historico,
  agora: number,
): Chegada[] {
  const distPonto = padrao.dist[indicePonto]
  if (distPonto === undefined) return []

  const perfil = perfilVigente(padrao.perfis, minutosDoDia(agora))
  const perfilValido = perfil !== null && perfil.t.length === padrao.dist.length
  const basePerfil = perfilValido ? tempoDoPerfil(padrao, perfil) : null

  const chegadas: Chegada[] = []
  for (const leitura of leiturasAtuais) {
    const metros = distPonto - leitura.distancia
    if (metros <= 0) continue

    let base: TempoBase = tempoReserva
    let origem: Chegada['base'] = 'reserva'
    if (basePerfil && basePerfil(leitura.distancia, distPonto) > 0) {
      base = basePerfil
      origem = 'perfil'
    }

    const razao = razaoDeAtraso(leitura, historico[leitura.veiculo], base)
    const desdeLeitura = Math.max(0, (agora - leitura.instante) / 1000)
    const segundos = Math.max(0, base(leitura.distancia, distPonto) * (razao ?? 1) - desdeLeitura)

    chegadas.push({ veiculo: leitura.veiculo, segundos, metros, base: origem, corrigido: razao !== null })
  }

  return chegadas.toSorted((a, b) => a.segundos - b.segundos).slice(0, MAXIMO_DE_CHEGADAS)
}

/** Junta as leituras novas ao histórico, sem repetir HR, e descarta o que passou da janela. */
export function atualizarHistorico(
  historico: Historico,
  leituras: readonly Posicao[],
  agora: number,
): Historico {
  const novo: Historico = {}
  const limite = agora - JANELA_HISTORICO_MS
  const veiculos = new Set([...Object.keys(historico), ...leituras.map((l) => l.veiculo)])
  for (const veiculo of veiculos) {
    const lista = (historico[veiculo] ?? []).filter((a) => a.instante >= limite)
    const atual = leituras.find((l) => l.veiculo === veiculo)
    if (atual) {
      // DT menor que o último = viagem nova: o histórico da anterior não serve mais.
      const ultimo = lista.at(-1)
      if (ultimo && atual.distancia < ultimo.distancia - AVANCO_MINIMO_M) lista.length = 0
      if (!lista.some((a) => a.instante === atual.instante))
        lista.push({ distancia: atual.distancia, instante: atual.instante })
    }
    if (lista.length > 0) novo[veiculo] = lista.slice(-20)
  }
  return novo
}

/** Um padrão do grupo escolhido, com o índice do ponto nele e os NL/SV do feed que caem nele. */
export interface AlvoDoGrupo {
  padrao: Padrao
  indicePonto: number
  filtro: FiltroFeed
}

/**
 * Junta os tempos das sublinhas de uma linha num sentido: cada ônibus é calculado no padrão
 * dele (pelo NL e SV) e ficam os 3 menores no total.
 */
export function estimarChegadasDoGrupo(
  alvos: readonly AlvoDoGrupo[],
  leiturasAtuais: readonly LeituraOnibus[],
  historico: Historico,
  agora: number,
): Chegada[] {
  const melhores = new Map<string, Chegada>()
  for (const { padrao, indicePonto, filtro } of alvos) {
    const leituras = leiturasAtuais.filter((l) => cabeNoFiltro(l, filtro))
    for (const c of estimarChegadas(padrao, indicePonto, leituras, historico, agora)) {
      const atual = melhores.get(c.veiculo)
      if (!atual || c.segundos < atual.segundos) melhores.set(c.veiculo, c)
    }
  }
  return [...melhores.values()].toSorted((a, b) => a.segundos - b.segundos).slice(0, MAXIMO_DE_CHEGADAS)
}
