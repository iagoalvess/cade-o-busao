// Dados fixos (bh.json): carregamento e buscas usadas na configuração.
import { browser } from 'wxt/browser'
import type { AlvoDoGrupo } from './eta'
import { filtroDoPadrao, type FiltroFeed } from './feed'
import type { DadosBH, Linha, Padrao, Ponto } from './tipos-dados'

export type ResultadoDados = { ok: true; dados: DadosBH } | { ok: false; detalhe: string }

let emCache: Promise<ResultadoDados> | null = null

/** Carrega `public/dados/bh.json` uma vez por contexto (popup ou service worker). */
export function carregarDados(): Promise<ResultadoDados> {
  emCache ??= (async (): Promise<ResultadoDados> => {
    try {
      // getURL é tipado pelos arquivos de public/; o bh.json é gerado à parte.
      const endereco = (browser.runtime.getURL as (caminho: string) => string)('/dados/bh.json')
      const resposta = await fetch(endereco)
      if (!resposta.ok) return { ok: false, detalhe: `bh.json: HTTP ${resposta.status}` }
      return { ok: true, dados: (await resposta.json()) as DadosBH }
    } catch (erro) {
      return { ok: false, detalhe: erro instanceof Error ? erro.message : String(erro) }
    }
  })()
  const atual = emCache
  // Falhou: tenta de novo na próxima chamada.
  void atual.then((r) => {
    if (!r.ok && emCache === atual) emCache = null
  })
  return atual
}

/** Minúsculas e sem acento, para a busca. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export const LIMITE_BUSCA = 20

/** Pontos cujo nome contém todos os trechos digitados (sem acento, sem diferenciar maiúsculas). */
export function buscarPontos(pontos: readonly Ponto[], termo: string, limite = LIMITE_BUSCA): Ponto[] {
  const trechos = normalizar(termo)
    .split(/[\s,]+/)
    .filter(Boolean)
  if (trechos.length === 0 || trechos.join('').length < 2) return []
  const achados: Ponto[] = []
  for (const ponto of pontos) {
    const nome = normalizar(ponto.nome)
    if (trechos.every((t) => nome.includes(t) || ponto.id === t)) {
      achados.push(ponto)
      if (achados.length >= limite) break
    }
  }
  return achados
}

/** Uma linha num sentido, com todas as sublinhas (padrões) que passam no ponto. */
export interface OpcaoDeLinha {
  /** "numero:sentido" */
  chave: string
  numero: string
  nome: string
  destino: string
  padroes: Padrao[]
}

/**
 * Índices do ponto no padrão, em ordem (o ponto pode se repetir, caso 3.1). O último ponto do
 * padrão fica de fora: ali o ônibus termina (inclusive quando ele é igual ao primeiro, circular).
 */
export function indicesDoPonto(padrao: Padrao, pontoId: string): number[] {
  const indices: number[] = []
  for (let i = 0; i < padrao.pontos.length - 1; i++) if (padrao.pontos[i] === pontoId) indices.push(i)
  return indices
}

/**
 * Linhas que passam no ponto, juntando os padrões de mesma linha e sentido num item só.
 * O ponto final de um padrão não conta (o ônibus termina ali).
 */
export function linhasDoPonto(dados: DadosBH, pontoId: string): OpcaoDeLinha[] {
  const linhas = new Map<string, Linha>(dados.linhas.map((l) => [l.numero, l]))
  const grupos = new Map<string, OpcaoDeLinha>()
  const padroes = dados.padroes
    .filter((p) => indicesDoPonto(p, pontoId).length > 0)
    .toSorted((a, b) => a.id.localeCompare(b.id))
  for (const padrao of padroes) {
    const chave = `${padrao.linha}:${padrao.sentido}`
    const grupo = grupos.get(chave)
    if (grupo) grupo.padroes.push(padrao)
    else {
      grupos.set(chave, {
        chave,
        numero: padrao.linha,
        nome: linhas.get(padrao.linha)?.nome ?? '',
        destino: padrao.destino,
        padroes: [padrao],
      })
    }
  }
  return [...grupos.values()].toSorted(
    (a, b) => a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }) || a.chave.localeCompare(b.chave),
  )
}

/** Os padrões guardados na configuração, na ordem guardada, sem os que sumiram dos dados. */
export function padroesPorId(dados: DadosBH, ids: readonly string[]): Padrao[] {
  return ids.flatMap((id) => dados.padroes.find((p) => p.id === id) ?? [])
}

/** Os padrões da configuração prontos para a conta: índices e coordenadas do ponto, e o filtro do feed. */
export function montarAlvos(dados: DadosBH, pontoId: string, padraoIds: readonly string[]): AlvoDoGrupo[] {
  const ponto = dados.pontos.find((p) => p.id === pontoId)
  if (!ponto) return []
  return padroesPorId(dados, padraoIds)
    .map((padrao) => ({
      padrao,
      indices: indicesDoPonto(padrao, pontoId),
      ponto: { lat: ponto.lat, lon: ponto.lon },
      filtro: filtroDoPadrao(padrao, dados.padroes),
    }))
    .filter((a) => a.indices.length > 0)
}

// ---------- Recorte: só o que o ciclo precisa da linha escolhida ----------

/**
 * O pedaço do bh.json que o service worker usa a cada ciclo, salvo em `local:recorte` junto com a
 * configuração. Evita reler e processar o bh.json inteiro (2,9 MB) a cada 30 s.
 */
export interface Recorte {
  /** identidade do bh.json de onde saiu (ver VERSAO_DADOS em versao-dados.ts) */
  versao: string
  pontoId: string
  padraoIds: string[]
  /** os padrões da configuração, completos, na ordem guardada */
  padroes: Padrao[]
  /** só o ponto escolhido: a conta usa as coordenadas dele (GPS do caso 1.2) */
  pontos: Ponto[]
  /** filtro do feed de cada padrão, calculado com todos os padrões (o sentido único da linha depende deles) */
  filtros: Record<string, FiltroFeed>
}

export interface OrigemDoRecorte {
  pontoId: string
  padraoIds: readonly string[]
}

export function montarRecorte(dados: DadosBH, config: OrigemDoRecorte, versao: string): Recorte {
  const padroes = padroesPorId(dados, config.padraoIds)
  return {
    versao,
    pontoId: config.pontoId,
    padraoIds: [...config.padraoIds],
    padroes,
    pontos: dados.pontos.filter((p) => p.id === config.pontoId),
    filtros: Object.fromEntries(padroes.map((p) => [p.id, filtroDoPadrao(p, dados.padroes)])),
  }
}

/** O recorte salvo serve para esta configuração e para o bh.json empacotado? */
export function recorteServe(
  recorte: Recorte | null,
  config: OrigemDoRecorte,
  versao: string,
): recorte is Recorte {
  return (
    recorte !== null &&
    recorte.versao === versao &&
    recorte.pontoId === config.pontoId &&
    recorte.padraoIds.length === config.padraoIds.length &&
    recorte.padraoIds.every((id, i) => id === config.padraoIds[i])
  )
}

/** Os alvos da conta a partir do recorte: o mesmo que `montarAlvos` faria com o bh.json inteiro. */
export function alvosDoRecorte(recorte: Recorte): AlvoDoGrupo[] {
  const ponto = recorte.pontos.find((p) => p.id === recorte.pontoId)
  if (!ponto) return []
  return recorte.padroes
    .map((padrao) => ({
      padrao,
      indices: indicesDoPonto(padrao, recorte.pontoId),
      ponto: { lat: ponto.lat, lon: ponto.lon },
      filtro: recorte.filtros[padrao.id] ?? { nl: padrao.nl, sv: [1, 2] },
    }))
    .filter((a) => a.indices.length > 0)
}

/**
 * Usa o recorte salvo se ele serve; senão (ausente, bh.json de outra versão ou configuração trocada)
 * carrega o bh.json e monta outro. `remontado` diz se é preciso gravar.
 */
export async function garantirRecorte(
  salvo: Recorte | null,
  config: OrigemDoRecorte,
  versao: string,
  carregar: () => Promise<ResultadoDados>,
): Promise<{ ok: true; recorte: Recorte; remontado: boolean } | { ok: false; detalhe: string }> {
  if (recorteServe(salvo, config, versao)) return { ok: true, recorte: salvo, remontado: false }
  const carregados = await carregar()
  if (!carregados.ok) return carregados
  return { ok: true, recorte: montarRecorte(carregados.dados, config, versao), remontado: true }
}
