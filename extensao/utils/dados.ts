// Dados fixos (bh.json): carregamento e buscas usadas na configuração.
import { browser } from 'wxt/browser'
import type { AlvoDoGrupo } from './eta'
import { filtroDoPadrao } from './feed'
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
