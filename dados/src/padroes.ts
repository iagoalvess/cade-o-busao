// Monta os padrões (sublinha + sentido) e o DadosBH a partir do GTFS já lido. Funções puras.

import type { DadosBH, Linha, Padrao, PerfilHorario, Ponto } from '../../extensao/utils/tipos-dados.ts'
import type { LinhaBd } from './bdlinha.ts'
import { type Registro, type ViagemResumida, distValida } from './gtfs.ts'

export interface ViagemGtfs {
  tripId: string
  /** route_short_name */
  rota: string
  /** trip_short_name sem espaços, ex.: "01" */
  sufixo: string
  sentido: 0 | 1
  shapeId: string
  destino: string
}

/** Sequência de pontos de uma chave (shape + pontos), com a distância da primeira viagem que a usou. */
export interface Sequencia {
  pontos: string[]
  distKm: number[]
}

export interface Calibracao {
  global: number
  porPadrao?: Record<string, number>
}

export const CALIBRACAO_PADRAO: Calibracao = { global: 0.976 }

/** Faixas horárias dos perfis, em minutos desde 00:00. */
export const FAIXAS: [number, number][] = [
  [0, 360],
  [360, 540],
  [540, 960],
  [960, 1140],
  [1140, 1440],
]

export interface PadraoMontado extends Padrao {
  /** quantas viagens do GTFS caem no padrão (para escolher a sublinha principal da rota) */
  viagens: number
  /** shape da viagem representativa (para refazer a distância quando o GTFS vem quebrado) */
  shapeId: string
}

export function idPadrao(sublinha: string, sentido: 0 | 1): string {
  return `${sublinha}:${sentido}`
}

export function mediana(valores: number[]): number {
  const v = valores.toSorted((a, b) => a - b)
  const meio = Math.floor(v.length / 2)
  if (v.length % 2 === 1) return v[meio] ?? 0
  return Math.round(((v[meio - 1] ?? 0) + (v[meio] ?? 0)) / 2)
}

/** O valor mais frequente; empate fica com o que apareceu primeiro. */
function maisFrequente<T>(valores: T[]): T | undefined {
  const contagem = new Map<T, number>()
  for (const v of valores) contagem.set(v, (contagem.get(v) ?? 0) + 1)
  let melhor: T | undefined
  let max = 0
  for (const [v, n] of contagem) {
    if (n > max) {
      melhor = v
      max = n
    }
  }
  return melhor
}

export function faixaDe(inicioSegundos: number): [number, number] | undefined {
  const minuto = Math.floor(inicioSegundos / 60) % 1440
  return FAIXAS.find(([de, ate]) => minuto >= de && minuto < ate)
}

/**
 * Mediana dos tempos por faixa horária. Faixa sem viagem fica de fora; faixas vizinhas com
 * tempos iguais viram uma só (ex.: [540, 1140]), o que corta ~450 KB do bh.json.
 */
export function perfis(resumos: ViagemResumida[]): PerfilHorario[] {
  const lista: PerfilHorario[] = []
  for (const faixa of FAIXAS) {
    const naFaixa = resumos.filter((r) => faixaDe(r.inicio) === faixa)
    const primeira = naFaixa[0]
    if (!primeira) continue
    const t = primeira.t.map((_, i) => mediana(naFaixa.map((r) => r.t[i] ?? 0)))
    const anterior = lista.at(-1)
    if (anterior && anterior.faixa[1] === faixa[0] && anterior.t.every((v, i) => v === t[i])) {
      anterior.faixa = [anterior.faixa[0], faixa[1]]
    } else lista.push({ faixa: [faixa[0], faixa[1]], t })
  }
  return lista
}

/**
 * Um padrão por sublinha + sentido. A viagem representativa é a do shape mais comum e,
 * dentro dele, da sequência de pontos mais comum. Os perfis usam as viagens dessa sequência.
 * Não olha o calendar (Decisão 2).
 */
export function montarPadroes(
  viagens: Map<string, ViagemGtfs>,
  resumos: ViagemResumida[],
  sequencias: Map<string, Sequencia>,
  calibracao: Calibracao = CALIBRACAO_PADRAO,
): PadraoMontado[] {
  const grupos = new Map<string, { viagem: ViagemGtfs; resumos: ViagemResumida[] }>()
  for (const r of resumos) {
    const viagem = viagens.get(r.tripId)
    if (!viagem) continue
    const id = idPadrao(`${viagem.rota}-${viagem.sufixo}`, viagem.sentido)
    const grupo = grupos.get(id) ?? { viagem, resumos: [] }
    grupo.resumos.push(r)
    grupos.set(id, grupo)
  }

  const padroes: PadraoMontado[] = []
  for (const [id, grupo] of grupos) {
    const shapeDe = (r: ViagemResumida) => viagens.get(r.tripId)?.shapeId ?? ''
    const shape = maisFrequente(grupo.resumos.map(shapeDe))
    const doShape = grupo.resumos.filter((r) => shapeDe(r) === shape)
    // Prefere sequência com shape_dist_traveled crescente; se nenhuma tiver, fica a mais comum.
    const validas = doShape.filter((r) => distValida(sequencias.get(r.chave)?.distKm ?? []))
    const chave = maisFrequente((validas.length > 0 ? validas : doShape).map((r) => r.chave))
    const sequencia = chave === undefined ? undefined : sequencias.get(chave)
    const representativa = doShape.find((r) => r.chave === chave)
    if (!sequencia || !representativa || sequencia.pontos.length < 2) continue

    const fator = calibracao.porPadrao?.[id] ?? calibracao.global
    const { rota, sufixo, sentido } = grupo.viagem
    padroes.push({
      id,
      linha: rota,
      sublinha: `${rota}-${sufixo}`,
      nl: [],
      sentido,
      destino: viagens.get(representativa.tripId)?.destino ?? grupo.viagem.destino,
      fator,
      pontos: sequencia.pontos,
      dist: sequencia.distKm.map((km) => Math.round(km * 1000 * fator)),
      perfis: perfis(doShape.filter((r) => r.chave === chave)),
      viagens: grupo.resumos.length,
      shapeId: shape ?? '',
    })
  }
  return padroes.toSorted((a, b) => a.id.localeCompare(b.id))
}

export interface PontoShape {
  lat: number
  lon: number
  /** shape_dist_traveled em km (só nos pontos do shape) */
  km?: number
}

function distanciaQuadrada(a: PontoShape, b: PontoShape): number {
  const dLat = a.lat - b.lat
  const dLon = (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)
  return dLat * dLat + dLon * dLon
}

/**
 * Refaz a distância (km) dos pontos pela shape, para as viagens cujo shape_dist_traveled vem com
 * zeros no meio. Cada ponto vai para o ponto da shape mais perto, sempre andando para a frente e
 * no máximo `janelaKm` adiante do anterior (evita pular para a volta em rota circular). A busca
 * começa em `kmInicial` (o shape_dist do primeiro ponto, que costuma estar certo).
 */
export function distPelaShape(
  pontos: PontoShape[],
  shape: PontoShape[],
  kmInicial = 0,
  janelaKm = 5,
): number[] {
  const km = shape.map((p) => p.km ?? 0)
  let inicio = Math.max(
    0,
    km.findIndex((k) => k >= kmInicial - 0.2),
  )
  return pontos.map((ponto) => {
    let melhor = inicio
    let menor = Infinity
    for (let j = inicio; j < shape.length; j++) {
      if ((km[j] ?? 0) > (km[inicio] ?? 0) + janelaKm) break
      const d = distanciaQuadrada(ponto, shape[j] ?? ponto)
      if (d < menor) {
        menor = d
        melhor = j
      }
    }
    inicio = melhor
    return km[melhor] ?? 0
  })
}

export interface NlSemPadrao {
  linha: LinhaBd
  motivo: 'uso interno (9999)' | 'linha mãe sem sufixo' | 'rota fora do GTFS' | 'sublinha fora do GTFS'
}

/**
 * Preenche `nl` de cada padrão. Se a sublinha da bdlinha não existe no GTFS mas a rota existe,
 * o NL vai para a sublinha principal da rota (a de mais viagens), como reserva (fase 0, item 4).
 */
export function associarNl(
  padroes: PadraoMontado[],
  bdlinha: LinhaBd[],
): { semPadrao: NlSemPadrao[]; reserva: LinhaBd[] } {
  const porSublinha = new Map<string, PadraoMontado[]>()
  const porRota = new Map<string, PadraoMontado[]>()
  for (const p of padroes) {
    porSublinha.set(p.sublinha, [...(porSublinha.get(p.sublinha) ?? []), p])
    porRota.set(p.linha, [...(porRota.get(p.linha) ?? []), p])
  }

  const semPadrao: NlSemPadrao[] = []
  const reserva: LinhaBd[] = []
  for (const bd of bdlinha) {
    if (bd.rota === '9999') {
      semPadrao.push({ linha: bd, motivo: 'uso interno (9999)' })
      continue
    }
    if (bd.sufixo === null) {
      semPadrao.push({ linha: bd, motivo: 'linha mãe sem sufixo' })
      continue
    }
    let alvo = porSublinha.get(bd.linha)
    if (!alvo) {
      const daRota = porRota.get(bd.rota)
      if (!daRota) {
        semPadrao.push({ linha: bd, motivo: 'rota fora do GTFS' })
        continue
      }
      const viagensPorSublinha = new Map<string, number>()
      for (const p of daRota)
        viagensPorSublinha.set(p.sublinha, (viagensPorSublinha.get(p.sublinha) ?? 0) + p.viagens)
      const principal = [...viagensPorSublinha].toSorted(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      )[0]?.[0]
      alvo = daRota.filter((p) => p.sublinha === principal)
      if (alvo.length === 0) {
        semPadrao.push({ linha: bd, motivo: 'sublinha fora do GTFS' })
        continue
      }
      reserva.push(bd)
    }
    for (const p of alvo) if (!p.nl.includes(bd.nl)) p.nl.push(bd.nl)
  }
  for (const p of padroes) p.nl = p.nl.toSorted((a, b) => a - b)
  return { semPadrao, reserva }
}

const arredondar5 = (x: number) => Math.round(x * 1e5) / 1e5

/** Junta tudo no formato do contrato. Só entram padrões com NL e os pontos e linhas que eles usam. */
export function montarDados(
  versao: string,
  geradoEm: string,
  padroes: PadraoMontado[],
  stops: Map<string, Registro>,
  rotas: Map<string, Registro>,
): DadosBH {
  const usados = padroes
    .filter((p) => p.nl.length > 0)
    .map(({ viagens: _viagens, shapeId: _shapeId, ...padrao }): Padrao => padrao)

  const idsPontos = [...new Set(usados.flatMap((p) => p.pontos))].toSorted()
  const pontos: Ponto[] = idsPontos.map((id) => {
    const s = stops.get(id)
    return {
      id,
      nome: (s?.stop_name ?? '').trim(),
      lat: arredondar5(Number(s?.stop_lat)),
      lon: arredondar5(Number(s?.stop_lon)),
    }
  })

  const linhas: Linha[] = [...new Set(usados.map((p) => p.linha))].toSorted().map((numero) => {
    const r = rotas.get(numero)
    return {
      numero,
      nome: (r?.route_long_name ?? '').trim(),
      cor: (r?.route_color ?? '').trim().replace(/^#/, ''),
    }
  })

  return { versao, geradoEm, pontos, linhas, padroes: usados }
}
