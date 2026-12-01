// Dados fixos (bh.json): carregamento e buscas usadas na configuração.
import { browser } from 'wxt/browser'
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

export interface OpcaoDeLinha {
  padrao: Padrao
  linha: Linha | undefined
}

/** Padrões que passam no ponto, por número de linha. O ponto final de um padrão não entra (o ônibus termina ali). */
export function linhasDoPonto(dados: DadosBH, pontoId: string): OpcaoDeLinha[] {
  const linhas = new Map(dados.linhas.map((l) => [l.numero, l]))
  return dados.padroes
    .filter((p) => {
      const i = p.pontos.indexOf(pontoId)
      return i >= 0 && i < p.pontos.length - 1
    })
    .map((padrao) => ({ padrao, linha: linhas.get(padrao.linha) }))
    .toSorted(
      (a, b) =>
        a.padrao.linha.localeCompare(b.padrao.linha, 'pt-BR', { numeric: true }) ||
        a.padrao.id.localeCompare(b.padrao.id),
    )
}
