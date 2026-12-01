import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { RECORTES, leiturasDo } from './__fixtures__/recortes'
import { configuracao, recorte as recorteItem, salvarConfiguracao, type Configuracao } from './armazenamento'
import { alvosDoRecorte, garantirRecorte, montarAlvos, montarRecorte, type ResultadoDados } from './dados'
import { memoriaVazia } from './eta'
import { passoDoCiclo, type EstadoDoCiclo } from './passo'
import type { DadosBH, Ponto } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

const dados = mini as DadosBH
const VERSAO = '202611301906|2026-12-01T12:00:00-03:00'
const GRUPO = { pontoId: '102', padraoIds: ['9202-01:0', '9202-03:0'] }

describe('montarRecorte', () => {
  it('guarda só os padrões da configuração e o ponto escolhido, iguais aos do bh.json', () => {
    const r = montarRecorte(dados, GRUPO, VERSAO)
    expect(r.versao).toBe(VERSAO)
    expect(r.padroes).toEqual(dados.padroes.filter((p) => GRUPO.padraoIds.includes(p.id)))
    expect(r.padroes.map((p) => p.id)).toEqual(GRUPO.padraoIds)
    expect(r.pontos).toEqual(dados.pontos.filter((p) => p.id === '102'))
    expect(r.filtros).toEqual({ '9202-01:0': { nl: [664], sv: [1] }, '9202-03:0': { nl: [665], sv: [1] } })
  })

  it('gera os mesmos alvos que o bh.json inteiro', () => {
    expect(alvosDoRecorte(montarRecorte(dados, GRUPO, VERSAO))).toEqual(
      montarAlvos(dados, GRUPO.pontoId, GRUPO.padraoIds),
    )
  })
})

describe('equivalência no ciclo', () => {
  it('um passo com o recorte dá o mesmo resultado que com o bh.json inteiro (recorte real)', () => {
    // Os dois sentidos reais da 1502-01: a linha tem sentido 1, então o filtro não é de sentido único.
    const ida = RECORTES.dtPresoNoFim!
    const volta = RECORTES.paradoNoPonto!
    const pontos: Ponto[] = [ida, volta].flatMap((r) =>
      r.padrao.pontos.map((id, i) => ({
        id,
        nome: id,
        lat: r.padrao.coords[i]![0]!,
        lon: r.padrao.coords[i]![1]!,
      })),
    )
    const completos: DadosBH = {
      versao: 'x',
      geradoEm: 'x',
      pontos: [...new Map(pontos.map((p) => [p.id, p])).values()],
      linhas: [],
      padroes: [ida.padrao, volta.padrao],
    }
    const config = { pontoId: volta.esperado[0]!.ponto, padraoIds: [volta.padrao.id] }
    const pelosDados = montarAlvos(completos, config.pontoId, config.padraoIds)
    const peloRecorte = alvosDoRecorte(montarRecorte(completos, config, VERSAO))
    expect(peloRecorte).toEqual(pelosDados)

    const inicial: EstadoDoCiclo = {
      memoria: memoriaVazia(),
      totais: [],
      manual: { ate: null, alvo: null, habitualParadoAte: null },
    }
    let a = inicial
    let b = inicial
    for (const leitura of leiturasDo(volta)) {
      const feed = { ok: true as const, leituras: [leitura], daLinha: 1, semSinal: 0, totalLinhas: 2500 }
      const agora = leitura.instante + 20_000
      const ra = passoDoCiclo(a, pelosDados, feed, agora)
      const rb = passoDoCiclo(b, peloRecorte, feed, agora)
      expect(rb).toEqual(ra)
      a = ra.estado
      b = rb.estado
    }
  })
})

describe('garantirRecorte (fallback)', () => {
  const salvo = montarRecorte(dados, GRUPO, VERSAO)
  const carregar = () => vi.fn<() => Promise<ResultadoDados>>(async () => ({ ok: true, dados }))

  it('usa o recorte salvo quando ele serve, sem abrir o bh.json', async () => {
    const f = carregar()
    expect(await garantirRecorte(salvo, GRUPO, VERSAO, f)).toEqual({
      ok: true,
      recorte: salvo,
      remontado: false,
    })
    expect(f).not.toHaveBeenCalled()
  })

  it.each([
    ['recorte ausente', null, GRUPO, VERSAO],
    ['bh.json de outra versão', salvo, GRUPO, 'outra'],
    ['outro ponto', salvo, { ...GRUPO, pontoId: '103' }, VERSAO],
    ['outros padrões', salvo, { ...GRUPO, padraoIds: ['9202-01:0'] }, VERSAO],
  ])('%s: carrega o bh.json e remonta', async (_caso, guardado, config, versao) => {
    const f = carregar()
    const r = await garantirRecorte(guardado, config, versao, f)
    expect(f).toHaveBeenCalledOnce()
    expect(r).toEqual({ ok: true, recorte: montarRecorte(dados, config, versao), remontado: true })
  })

  it('sem conseguir abrir o bh.json, devolve o erro', async () => {
    const r = await garantirRecorte(null, GRUPO, VERSAO, async () => ({ ok: false, detalhe: 'HTTP 404' }))
    expect(r).toEqual({ ok: false, detalhe: 'HTTP 404' })
  })
})

describe('salvarConfiguracao', () => {
  beforeEach(() => fakeBrowser.reset())

  it('grava a configuração e o recorte correspondente', async () => {
    const nova: Configuracao = { ...GRUPO, caminhadaMin: 5, horarioHabitual: null }
    await salvarConfiguracao(nova, dados, VERSAO)
    expect(await configuracao.getValue()).toEqual(nova)
    expect(await recorteItem.getValue()).toEqual(montarRecorte(dados, GRUPO, VERSAO))

    const trocada: Configuracao = { ...nova, pontoId: '103', padraoIds: ['9202-01:1'] }
    await salvarConfiguracao(trocada, dados, VERSAO)
    expect(await recorteItem.getValue()).toEqual(montarRecorte(dados, trocada, VERSAO))
  })
})
