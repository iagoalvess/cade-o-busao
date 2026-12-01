// Leitura do feed em tempo real da PBH (docs/fase-0.md). Tudo que depende do formato do feed fica aqui.
import { lerHorarioFeed } from './horario'
import { PARAMETROS_ETA } from './parametros'
import type { Padrao } from './tipos-dados'

export const ENDERECO_FEED = 'https://temporeal.pbh.gov.br/?param=C'
/** Leitura com HR mais velho que isso conta como "sem sinal". */
export const IDADE_MAXIMA_MS = 3 * 60_000
/** Relógio do ônibus adiantado: tolera um pouco, o resto também é "sem sinal". */
const FUTURO_TOLERADO_MS = 60_000
const TEMPO_LIMITE_MS = 15_000

export type SentidoFeed = 1 | 2

export interface LeituraOnibus {
  /** NV: número de ordem do veículo */
  veiculo: string
  /** NL: código interno da linha */
  nl: number
  /** SV: 1 ida, 2 volta */
  sv: SentidoFeed
  /** DT: metros desde o início da viagem atual */
  distancia: number
  /** HR em epoch ms */
  instante: number
  lat: number
  lon: number
  /** VL: velocidade instantânea */
  velocidade: number
}

export interface FiltroFeed {
  nl: readonly number[]
  sv: readonly SentidoFeed[]
}

export interface FeedLido {
  ok: true
  /** ônibus da linha e do sentido pedidos, com leitura recente */
  leituras: LeituraOnibus[]
  /** linhas do feed com o NL pedido, em qualquer sentido e idade (0 = linha fora de operação) */
  daLinha: number
  /** do sentido pedido, mas com HR velho ou no futuro */
  semSinal: number
  /** todas as linhas de ônibus do CSV, antes do filtro (para detectar resposta parcial) */
  totalLinhas: number
}

export interface FalhaFeed {
  ok: false
  erro: 'rede' | 'http' | 'formato'
  detalhe: string
}

export type ResultadoFeed = FeedLido | FalhaFeed

/**
 * Quais NL e SV do feed caem neste padrão. SV=1 → sentido 0, SV=2 → sentido 1;
 * se a linha só tem o sentido 0 (circular), qualquer SV 1/2 vale (Decisão 3).
 */
export function filtroDoPadrao(padrao: Padrao, padroes: readonly Padrao[]): FiltroFeed {
  const temSentido1 = padroes.some((p) => p.linha === padrao.linha && p.sentido === 1)
  const sv: SentidoFeed[] = !temSentido1 ? [1, 2] : padrao.sentido === 0 ? [1] : [2]
  return { nl: padrao.nl, sv }
}

/** União dos filtros de vários padrões (as sublinhas de uma linha num sentido). */
export function filtroDoGrupo(grupo: readonly Padrao[], padroes: readonly Padrao[]): FiltroFeed {
  const filtros = grupo.map((p) => filtroDoPadrao(p, padroes))
  return {
    nl: [...new Set(filtros.flatMap((f) => f.nl))],
    sv: [...new Set(filtros.flatMap((f) => f.sv))].toSorted(),
  }
}

/** O ônibus cai no filtro? */
export const cabeNoFiltro = (leitura: Pick<LeituraOnibus, 'nl' | 'sv'>, filtro: FiltroFeed): boolean =>
  filtro.nl.includes(leitura.nl) && filtro.sv.includes(leitura.sv)

const COLUNAS = ['HR', 'LT', 'LG', 'NV', 'VL', 'NL', 'SV', 'DT'] as const
type Coluna = (typeof COLUNAS)[number]

const numero = (texto: string | undefined): number => {
  const limpo = (texto ?? '').trim()
  return limpo === '' ? Number.NaN : Number(limpo.replace(',', '.'))
}

/** Lê o CSV do feed (`;`, decimal com vírgula) e guarda só os ônibus do filtro. Não lança exceção. */
export function lerFeedCsv(csv: string, filtro: FiltroFeed, agora: number): ResultadoFeed {
  const linhas = csv.split(/\r?\n/)
  const cabecalho = (linhas[0] ?? '').split(';').map((c) => c.trim().toUpperCase())
  const indice = {} as Record<Coluna, number>
  for (const coluna of COLUNAS) {
    const i = cabecalho.indexOf(coluna)
    if (i < 0) {
      const inicio = (linhas[0] ?? '').slice(0, 40)
      return { ok: false, erro: 'formato', detalhe: `Coluna ${coluna} ausente no feed (início: "${inicio}")` }
    }
    indice[coluna] = i
  }

  const nls = new Set(filtro.nl)
  const svs = new Set<number>(filtro.sv)
  const porVeiculo = new Map<string, LeituraOnibus>()
  let daLinha = 0
  let semSinal = 0
  let totalLinhas = 0

  for (let n = 1; n < linhas.length; n++) {
    const campos = (linhas[n] ?? '').split(';')
    if (campos.length < cabecalho.length) continue
    totalLinhas++
    const campo = (c: Coluna) => campos[indice[c]]

    const nl = numero(campo('NL'))
    if (!nls.has(nl)) continue
    daLinha++

    const sv = numero(campo('SV'))
    if (!svs.has(sv)) continue

    const instante = lerHorarioFeed(campo('HR') ?? '')
    const distancia = numero(campo('DT'))
    const veiculo = (campo('NV') ?? '').trim()
    if (instante === null || !Number.isFinite(distancia) || veiculo === '') continue
    if (agora - instante > IDADE_MAXIMA_MS || instante - agora > FUTURO_TOLERADO_MS) {
      semSinal++
      continue
    }

    const leitura: LeituraOnibus = {
      veiculo,
      nl,
      sv: sv as SentidoFeed,
      distancia,
      instante,
      lat: numero(campo('LT')),
      lon: numero(campo('LG')),
      velocidade: numero(campo('VL')),
    }
    const anterior = porVeiculo.get(veiculo)
    if (!anterior || anterior.instante < instante) porVeiculo.set(veiculo, leitura)
  }

  return { ok: true, leituras: [...porVeiculo.values()], daLinha, semSinal, totalLinhas }
}

/**
 * O feed às vezes responde 200 OK com só parte dos ônibus (caso 2.4). É parcial a resposta com
 * menos de 90% da mediana das últimas respostas boas, ou, sem histórico, com menos de 1.500 linhas.
 */
export function respostaParcial(totalLinhas: number, totaisRecentes: readonly number[]): boolean {
  const recentes = totaisRecentes.slice(-PARAMETROS_ETA.respostasNaMediana).toSorted((a, b) => a - b)
  if (recentes.length === 0) return totalLinhas < PARAMETROS_ETA.minimoLinhasSemHistorico
  const meio = Math.floor(recentes.length / 2)
  const mediana =
    recentes.length % 2 === 1
      ? (recentes[meio] ?? 0)
      : ((recentes[meio - 1] ?? 0) + (recentes[meio] ?? 0)) / 2
  return totalLinhas < PARAMETROS_ETA.fracaoMinimaResposta * mediana
}

/** Busca o feed e lê. Erros de rede e HTTP viram resultado tipado. */
export async function buscarFeed(
  filtro: FiltroFeed,
  agora: number,
  buscar: typeof fetch = fetch,
): Promise<ResultadoFeed> {
  let resposta: Response
  try {
    resposta = await buscar(ENDERECO_FEED, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    })
  } catch (erro) {
    return { ok: false, erro: 'rede', detalhe: erro instanceof Error ? erro.message : String(erro) }
  }
  if (!resposta.ok) return { ok: false, erro: 'http', detalhe: `HTTP ${resposta.status}` }
  try {
    // O servidor diz text/html, mas o corpo é CSV.
    return lerFeedCsv(await resposta.text(), filtro, agora)
  } catch (erro) {
    return { ok: false, erro: 'rede', detalhe: erro instanceof Error ? erro.message : String(erro) }
  }
}
