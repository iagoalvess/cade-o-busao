// Tempo de chegada: algoritmo D30 do backtest (docs/algoritmo-eta.md, §2 e §3).
// Cada trecho entre dois pontos usa a mediana dos últimos tempos observados por outros ônibus do
// mesmo padrão nos últimos 30 min; sem dado, o perfil do GTFS; sem perfil, 15 km/h.
// Os números ficam em parametros.ts.
import { cabeNoFiltro, type FiltroFeed, type LeituraOnibus } from './feed'
import { minutosDoDia } from './horario'
import { PARAMETROS_ETA as P } from './parametros'
import type { Padrao, PerfilHorario } from './tipos-dados'

export interface Coordenada {
  lat: number
  lon: number
}

/** Um padrão do grupo escolhido: onde o ponto está nele e quais ônibus do feed caem nele. */
export interface AlvoDoGrupo {
  padrao: Padrao
  /** índices do ponto no padrão, em ordem (o ponto pode aparecer mais de uma vez) */
  indices: number[]
  ponto: Coordenada
  filtro: FiltroFeed
}

/** O que se sabe de cada ônibus entre um ciclo e outro. */
export interface MemoriaVeiculo {
  instante: number
  dt: number
  lat: number
  lon: number
  nl: number
  sv: number
  /** padrão do grupo em que o ônibus caiu na última leitura (null = nenhum) */
  padraoId: string | null
  /** último ponto cruzado na viagem atual */
  cruzamento: { indice: number; instante: number } | null
  /** índices do ponto escolhido já passados nesta viagem: não voltam até a viagem nova */
  passou: number[]
  /** trocou de SV sem zerar o DT: fora da conta até o DT recomeçar */
  ignorado: boolean
}

/** Tempo observado num trecho (entre o ponto `e` e o `e + 1`), em segundos. */
export interface Evento {
  fim: number
  duracao: number
}

export interface MemoriaEta {
  veiculos: Record<string, MemoriaVeiculo>
  /** padrão → índice do trecho → eventos recentes (no máximo `amostrasPorTrecho`) */
  eventos: Record<string, Record<string, Evento[]>>
}

export const memoriaVazia = (): MemoriaEta => ({ veiculos: {}, eventos: {} })

export type SituacaoOnibus = 'a-caminho' | 'no-ponto' | 'no-terminal'

export interface Chegada {
  veiculo: string
  /** segundos até o ponto, a partir de `agora` (D30, sem margem) */
  segundos: number
  /** metros que faltam pela rota */
  metros: number
  situacao: SituacaoOnibus
  padraoId: string
  /** índice do ponto (no padrão do ônibus) a que esta chegada se refere */
  indice: number
  /** pode disparar o aviso: a caminho e antes da zona de chegada (caso 1.5) */
  avisavel: boolean
}

// ---------- Geometria ----------

const RAIO_DA_TERRA_M = 6_371_000
const RADIANO = Math.PI / 180

/** Coordenadas em metros num plano local centrado em `origem` (bom para poucos km). */
function noPlano(origem: Coordenada, p: Coordenada): [number, number] {
  const x = (p.lon - origem.lon) * RADIANO * RAIO_DA_TERRA_M * Math.cos(origem.lat * RADIANO)
  const y = (p.lat - origem.lat) * RADIANO * RAIO_DA_TERRA_M
  return [x, y]
}

export function distanciaM(a: Coordenada, b: Coordenada): number {
  return Math.hypot(...noPlano(a, b))
}

/** Menor distância do ponto ao trajeto em linha reta entre duas leituras. */
export function distanciaAoSegmentoM(ponto: Coordenada, a: Coordenada, b: Coordenada): number {
  const [ax, ay] = noPlano(ponto, a)
  const [bx, by] = noPlano(ponto, b)
  const dx = bx - ax
  const dy = by - ay
  const comprimento2 = dx * dx + dy * dy
  const t = comprimento2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / comprimento2))
  return Math.hypot(ax + t * dx, ay + t * dy)
}

// ---------- Memória: viagens, cruzamentos e "passou" ----------

const alvoDaLeitura = (alvos: readonly AlvoDoGrupo[], leitura: LeituraOnibus) =>
  alvos.find((a) => cabeNoFiltro(leitura, a.filtro))

/**
 * Junta as leituras novas à memória (casos 1.2, 1.3, 2.3 e os eventos do D30). Pura: devolve uma cópia.
 * - viagem nova: NL ou SV mudou, ou o DT caiu mais de 300 m; apaga o cruzamento e o "passou";
 * - trocou de SV sem zerar o DT: o ônibus fica ignorado até o DT < 500;
 * - cruzou pontos entre duas leituras (≤ 180 s): grava o tempo do trecho, se cruzou o anterior;
 * - "passou" (híbrida): o trajeto entre as leituras chegou a < 35 m do ponto, a leitura atual
 *   já está fora do raio e DT ≥ dist − 350; ou, sem isso, DT > dist + 286.
 */
export function atualizarMemoria(
  memoria: MemoriaEta,
  alvos: readonly AlvoDoGrupo[],
  leituras: readonly LeituraOnibus[],
  agora: number,
): MemoriaEta {
  const nova: MemoriaEta = structuredClone(memoria)

  for (const leitura of leituras.toSorted((a, b) => a.instante - b.instante)) {
    const anterior = nova.veiculos[leitura.veiculo]
    if (anterior && leitura.instante <= anterior.instante) continue

    const alvo = alvoDaLeitura(alvos, leitura)
    const viagemNova =
      !anterior ||
      anterior.nl !== leitura.nl ||
      anterior.sv !== leitura.sv ||
      leitura.distancia < anterior.dt - P.quedaViagemNovaM
    let ignorado = anterior?.ignorado ?? false
    if (anterior && anterior.sv !== leitura.sv && leitura.distancia >= P.dtRecomecoM) ignorado = true
    if (leitura.distancia < P.dtRecomecoM) ignorado = false

    const veiculo: MemoriaVeiculo = {
      instante: leitura.instante,
      dt: leitura.distancia,
      lat: leitura.lat,
      lon: leitura.lon,
      nl: leitura.nl,
      sv: leitura.sv,
      padraoId: alvo?.padrao.id ?? null,
      cruzamento: viagemNova ? null : (anterior?.cruzamento ?? null),
      passou: viagemNova ? [] : [...(anterior?.passou ?? [])],
      ignorado,
    }

    const continua =
      anterior !== undefined &&
      !viagemNova &&
      leitura.instante - anterior.instante <= P.intervaloMaxCruzamentoMs
    if (alvo && !ignorado) {
      if (continua && leitura.distancia > anterior.dt) {
        registrarCruzamentos(nova, alvo.padrao, anterior, leitura, veiculo)
      }
      for (const i of alvo.indices) {
        if (veiculo.passou.includes(i)) continue
        const dist = alvo.padrao.dist[i] ?? 0
        const pelaGps =
          continua &&
          distanciaAoSegmentoM(alvo.ponto, anterior, leitura) < P.raioGpsM &&
          distanciaM(alvo.ponto, leitura) > P.raioGpsM &&
          leitura.distancia >= dist - P.zonaAntesM
        if (pelaGps || leitura.distancia > dist + P.zonaDepoisM) veiculo.passou.push(i)
      }
    }
    nova.veiculos[leitura.veiculo] = veiculo
  }

  return podarMemoria(nova, agora)
}

function registrarCruzamentos(
  memoria: MemoriaEta,
  padrao: Padrao,
  anterior: MemoriaVeiculo,
  leitura: LeituraOnibus,
  veiculo: MemoriaVeiculo,
): void {
  const { dist } = padrao
  for (let j = 0; j < dist.length; j++) {
    const dj = dist[j] ?? 0
    if (dj <= anterior.dt || dj > leitura.distancia) continue
    const instante =
      anterior.instante +
      ((dj - anterior.dt) / (leitura.distancia - anterior.dt)) * (leitura.instante - anterior.instante)
    const cruzou = veiculo.cruzamento
    if (cruzou && cruzou.indice === j - 1) {
      const trechos = (memoria.eventos[padrao.id] ??= {})
      const lista = (trechos[String(j - 1)] ??= [])
      lista.push({ fim: instante, duracao: (instante - cruzou.instante) / 1000 })
      if (lista.length > P.amostrasPorTrecho) lista.splice(0, lista.length - P.amostrasPorTrecho)
    }
    veiculo.cruzamento = { indice: j, instante }
  }
}

function podarMemoria(memoria: MemoriaEta, agora: number): MemoriaEta {
  const limite = agora - P.janelaMs
  for (const [nv, v] of Object.entries(memoria.veiculos)) {
    if (v.instante < limite) delete memoria.veiculos[nv]
  }
  for (const [padraoId, trechos] of Object.entries(memoria.eventos)) {
    for (const [trecho, lista] of Object.entries(trechos)) {
      const recentes = lista.filter((e) => e.fim >= limite)
      if (recentes.length > 0) trechos[trecho] = recentes
      else delete trechos[trecho]
    }
    if (Object.keys(trechos).length === 0) delete memoria.eventos[padraoId]
  }
  return memoria
}

// ---------- Tempo até o ponto ----------

/** Perfil cuja faixa contém o minuto (aceita faixa que passa da meia-noite, ex.: [1380, 1500]). */
export function perfilVigente(perfis: readonly PerfilHorario[], minuto: number): PerfilHorario | null {
  return (
    perfis.find(
      ({ faixa: [ini, fim] }) =>
        (minuto >= ini && minuto < fim) || (minuto + 1440 >= ini && minuto + 1440 < fim),
    ) ?? null
  )
}

function mediana(valores: readonly number[]): number {
  const ordenados = valores.toSorted((a, b) => a - b)
  const meio = Math.floor(ordenados.length / 2)
  return ordenados.length % 2 === 1
    ? (ordenados[meio] ?? 0)
    : ((ordenados[meio - 1] ?? 0) + (ordenados[meio] ?? 0)) / 2
}

/**
 * Segundos (D30) para ir da posição `dt` até o ponto `indice`: soma trecho a trecho da mediana dos
 * eventos recentes; sem evento, o perfil da faixa horária; sem perfil, 15 km/h.
 */
export function tempoAtePonto(
  padrao: Padrao,
  indice: number,
  dt: number,
  eventos: Record<string, Evento[]> | undefined,
  agora: number,
): number {
  const { dist } = padrao
  if (dt >= (dist[indice] ?? 0)) return 0

  const perfil = perfilVigente(padrao.perfis, minutosDoDia(agora))
  const t = perfil && perfil.t.length === dist.length ? perfil.t : null
  const limite = agora - P.janelaMs

  const duracao = (e: number): number => {
    const recentes = (eventos?.[String(e)] ?? []).filter((ev) => ev.fim >= limite).slice(-P.amostrasPorTrecho)
    if (recentes.length > 0) return mediana(recentes.map((ev) => ev.duracao))
    const programado = t ? (t[e + 1] ?? 0) - (t[e] ?? 0) : -1
    if (programado >= 0) return programado
    return ((dist[e + 1] ?? 0) - (dist[e] ?? 0)) / P.velocidadeReservaMs
  }

  let p0 = 0
  while (p0 < indice - 1 && (dist[p0 + 1] ?? 0) <= dt) p0++
  let total = 0
  for (let e = p0; e < indice; e++) {
    const inicio = dist[e] ?? 0
    const fim = dist[e + 1] ?? inicio
    const fracao =
      e === p0 && fim > inicio ? Math.min(1, Math.max(0, (fim - Math.max(dt, inicio)) / (fim - inicio))) : 1
    total += fracao * duracao(e)
  }
  return total
}

/**
 * Próximas chegadas ao ponto num padrão, para as leituras que caem nele.
 * - fora: ônibus ignorado (troca de SV), em fim de linha (DT ≥ fim − 300) ou sem índice do ponto à frente;
 * - vale o 1º índice do ponto não passado com dist > DT − 350 (ponto repetido, 3.1);
 * - situação: no terminal (DT < 150 e VL = 0), no ponto (GPS < 35 m ou DT na zona) ou a caminho.
 */
export function estimarChegadas(
  alvo: AlvoDoGrupo,
  leituras: readonly LeituraOnibus[],
  memoria: MemoriaEta,
  agora: number,
): Chegada[] {
  const { padrao } = alvo
  const fimDaRota = padrao.dist.at(-1) ?? 0
  const chegadas: Chegada[] = []

  for (const leitura of leituras) {
    const v = memoria.veiculos[leitura.veiculo]
    if (v?.ignorado) continue
    if (leitura.distancia >= fimDaRota - P.fimDeLinhaM) continue
    const passou = v && v.padraoId === padrao.id ? v.passou : []
    const indice = alvo.indices.find(
      (i) => !passou.includes(i) && (padrao.dist[i] ?? 0) > leitura.distancia - P.zonaAntesM,
    )
    if (indice === undefined) continue

    const dist = padrao.dist[indice] ?? 0
    const noTerminal = leitura.distancia < P.terminalDtM && leitura.velocidade === 0
    const noPonto =
      distanciaM(alvo.ponto, leitura) < P.raioGpsM ||
      (leitura.distancia >= dist - P.zonaAntesM && leitura.distancia <= dist + P.zonaDepoisM)
    const situacao: SituacaoOnibus = noTerminal ? 'no-terminal' : noPonto ? 'no-ponto' : 'a-caminho'
    const tempo = tempoAtePonto(padrao, indice, leitura.distancia, memoria.eventos[padrao.id], agora)

    chegadas.push({
      veiculo: leitura.veiculo,
      segundos: Math.max(0, tempo - Math.max(0, agora - leitura.instante) / 1000),
      metros: Math.max(0, dist - leitura.distancia),
      situacao,
      padraoId: padrao.id,
      indice,
      avisavel: situacao === 'a-caminho' && leitura.distancia < dist - P.zonaAntesM,
    })
  }
  return chegadas.toSorted((a, b) => a.segundos - b.segundos)
}

/** Junta as sublinhas do grupo: cada ônibus é calculado no padrão dele; ficam os 3 menores. */
export function estimarChegadasDoGrupo(
  alvos: readonly AlvoDoGrupo[],
  leituras: readonly LeituraOnibus[],
  memoria: MemoriaEta,
  agora: number,
): Chegada[] {
  const melhores = new Map<string, Chegada>()
  for (const alvo of alvos) {
    const doPadrao = leituras.filter((l) => cabeNoFiltro(l, alvo.filtro))
    for (const c of estimarChegadas(alvo, doPadrao, memoria, agora)) {
      const atual = melhores.get(c.veiculo)
      if (!atual || c.segundos < atual.segundos) melhores.set(c.veiculo, c)
    }
  }
  return [...melhores.values()].toSorted((a, b) => a.segundos - b.segundos).slice(0, P.maximoDeChegadas)
}
