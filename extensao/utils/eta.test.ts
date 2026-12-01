import { describe, expect, it } from 'vitest'
import { RECORTES, alvoDo, instante, simular } from './__fixtures__/recortes'
import {
  atualizarMemoria,
  estimarChegadas,
  estimarChegadasDoGrupo,
  memoriaVazia,
  tempoAtePonto,
  type AlvoDoGrupo,
} from './eta'
import { filtroDoPadrao, type LeituraOnibus } from './feed'
import type { DadosBH, Padrao } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

const dados = mini as DadosBH
const padrao = (id: string): Padrao => dados.padroes.find((p) => p.id === id)!
const IDA = padrao('9202-01:0') // dist [0, 1500, 4000, 6000, 9000]; perfil 09:00–24:00 t [0, 300, 840, 1260, 1800]
const br = (h: number, m: number) => Date.UTC(2026, 11, 1, h + 3, m) // horário de Brasília
const AGORA = br(11, 33)
const MIN = 60_000

const alvoMini = (p: Padrao, indices: number[]): AlvoDoGrupo => ({
  padrao: p,
  indices,
  ponto: { lat: 0, lon: 0 }, // longe de tudo: só a regra do DT vale
  filtro: filtroDoPadrao(p, dados.padroes),
})
const leitura = (veiculo: string, distancia: number, extra: Partial<LeituraOnibus> = {}): LeituraOnibus => ({
  veiculo,
  nl: 664,
  sv: 1,
  distancia,
  instante: AGORA,
  lat: -19.9,
  lon: -43.9,
  velocidade: 20,
  ...extra,
})

describe('tempoAtePonto (D30)', () => {
  it('sem eventos é o perfil do GTFS', () => {
    expect(tempoAtePonto(IDA, 3, 1500, undefined, AGORA)).toBe(960) // 1260 − 300
    expect(tempoAtePonto(IDA, 3, 2750, undefined, AGORA)).toBe(690) // meio do trecho 1: 0,5 × 540 + 420
  })

  it('usa a mediana dos tempos observados no trecho e ignora os de mais de 30 min', () => {
    // trecho 1 programado em 540 s; observados 600, 660 e 500 → mediana 600 (+60 s)
    const eventos = {
      '1': [
        { fim: AGORA - 5 * MIN, duracao: 600 },
        { fim: AGORA - 4 * MIN, duracao: 660 },
        { fim: AGORA - 3 * MIN, duracao: 500 },
      ],
    }
    expect(tempoAtePonto(IDA, 3, 1500, eventos, AGORA)).toBe(1020)
    const velho = { '1': [{ fim: AGORA - 31 * MIN, duracao: 900 }] }
    expect(tempoAtePonto(IDA, 3, 1500, velho, AGORA)).toBe(960)
  })

  it('sem perfil na faixa horária ou no padrão, usa 15 km/h', () => {
    expect(tempoAtePonto(IDA, 3, 1500, undefined, br(3, 0))).toBeCloseTo(1080) // 4500 m
    expect(tempoAtePonto(padrao('4103-01:0'), 1, 3500, undefined, AGORA)).toBeCloseTo(1440) // 6000 m
  })
})

describe('atualizarMemoria', () => {
  it('grava o tempo de trecho de um ônibus e usa para o de trás', () => {
    const alvo = alvoMini(IDA, [3])
    // A anda de 1400 a 4100 m em 170 s: cruza o ponto 1 (1500) e o 2 (4000)
    const antes = leitura('A', 1400, { instante: AGORA - 170_000 })
    let memoria = atualizarMemoria(memoriaVazia(), [alvo], [antes], AGORA)
    memoria = atualizarMemoria(memoria, [alvo], [leitura('A', 4100)], AGORA)
    const duracao = (2500 / 2700) * 170
    expect(memoria.eventos[IDA.id]?.['1']?.[0]?.duracao).toBeCloseTo(duracao)
    const [b] = estimarChegadas(alvo, [leitura('B', 1500)], memoria, AGORA)
    expect(b?.segundos).toBeCloseTo(duracao + 420)
  })

  it('troca de SV sem zerar o DT: ignora o ônibus até o DT recomeçar', () => {
    const volta = padrao('9202-01:1')
    const alvo = alvoMini(volta, [3])
    let memoria = atualizarMemoria(
      memoriaVazia(),
      [alvo],
      [leitura('A', 3000, { sv: 1, instante: AGORA - MIN })],
      AGORA - MIN,
    )
    const trocou = leitura('A', 3000, { sv: 2 })
    memoria = atualizarMemoria(memoria, [alvo], [trocou], AGORA)
    expect(estimarChegadas(alvo, [trocou], memoria, AGORA)).toEqual([])
    const recomecou = leitura('A', 100, { sv: 2, instante: AGORA + MIN })
    memoria = atualizarMemoria(memoria, [alvo], [recomecou], AGORA + MIN)
    expect(estimarChegadas(alvo, [recomecou], memoria, AGORA + MIN)).toHaveLength(1)
  })

  it('DT que recua pouco não é viagem nova: o "passou" fica', () => {
    const r = RECORTES.dtRecuaPouco!
    const passos = simular(r, alvoDo(r, [5])) // dist[5] = 1.366 m, bem antes do recuo em 2.874 → 2.839
    const recuou = passos.findIndex((p) => p.leitura.distancia === 2839)
    expect(passos[recuou - 1]?.passou).toContain(5)
    expect(passos[recuou]?.passou).toContain(5)
  })

  it('DT que recua muito é viagem nova: o "passou" zera', () => {
    const r = RECORTES.dtRecuaMuito!
    const i = r.padrao.dist.findIndex((d) => d > 21_000)
    const passos = simular(r, alvoDo(r, [i]))
    const recuou = passos.findIndex((p) => p.leitura.distancia === 20510)
    expect(passos[recuou - 1]?.passou).toContain(i)
    expect(passos[recuou]?.passou).toEqual([])
    expect(passos[recuou]?.chegada?.indice).toBe(i)
  })
})

describe('recortes reais: chegada e passagem', () => {
  it('chegada normal com um ônibus 12 min à frente: erro < 2 min desde 10 min antes; passou até 60 s depois', () => {
    // Sem ônibus à frente o D30 é o perfil, que aqui erra ~3 min (a tabela é mais lenta que a viagem
    // real). O ônibus da frente refaz o trajeto real 12 min antes, como no regime do backtest.
    const r = RECORTES.chegadaNormal!
    const e = r.esperado[0]!
    const chegada = instante(e.chegadaFisica)
    const passos = simular(r, alvoDo(r, [e.indicePonto]), 12 * MIN)
    const antes = passos.filter((p) => p.agora < chegada && chegada - p.agora <= 10 * MIN)
    expect(antes.length).toBeGreaterThan(5)
    for (const p of antes) {
      expect(Math.abs((p.chegada?.segundos ?? Infinity) - (chegada - p.agora) / 1000)).toBeLessThan(120)
      expect(p.passou).toEqual([])
    }
    const depois = passos.filter((p) => p.leitura.instante > instante(e.saidaFisica) + MIN)
    expect(depois.length).toBeGreaterThan(0)
    for (const p of depois) expect(p.passou).toContain(e.indicePonto)
  })

  it('parado no ponto: "no ponto" na parada, nunca passado antes de chegar, passado 60 s depois de sair', () => {
    const r = RECORTES.paradoNoPonto!
    const e = r.esperado[0]!
    const passos = simular(r, alvoDo(r, [e.indicePonto]))
    for (const p of passos.filter((q) => q.leitura.instante < instante(e.chegadaFisica))) {
      expect(p.passou).toEqual([])
    }
    const parado = passos.filter(
      (p) => p.leitura.instante >= instante(e.chegadaFisica) && p.leitura.instante <= instante(e.saidaFisica),
    )
    expect(parado.length).toBeGreaterThan(2)
    for (const p of parado) expect(p.chegada?.situacao).toBe('no-ponto')
    const depois = passos.filter((p) => p.leitura.instante > instante(e.saidaFisica) + MIN)
    expect(depois.length).toBeGreaterThan(0)
    for (const p of depois) {
      expect(p.passou).toContain(e.indicePonto)
      expect(p.chegada).toBeUndefined()
    }
  })

  it('terminal com DT ≈ 0: "no terminal" até sair', () => {
    const r = RECORTES.terminalDtZero!
    const passos = simular(r, alvoDo(r, [3]))
    const parados = passos.filter((p) => p.leitura.distancia === 0)
    expect(parados.length).toBeGreaterThan(10)
    for (const p of parados) expect(p.chegada?.situacao).toBe('no-terminal')
    expect(passos.find((p) => p.leitura.distancia === 79)?.chegada?.situacao).toBe('a-caminho')
  })

  it('ponto repetido: entre as duas passagens, aparece para a 2ª (índice 36)', () => {
    const r = RECORTES.pontoRepetido!
    const primeira = r.esperado[0]!
    const segunda = r.esperado[1]!
    const passos = simular(r, alvoDo(r, [8, 36]))
    const entre = passos.filter(
      (p) =>
        p.leitura.instante > instante(primeira.saidaFisica) + MIN &&
        p.leitura.instante < instante(segunda.chegadaFisica) - 5 * MIN,
    )
    expect(entre.length).toBeGreaterThan(10)
    for (const p of entre) expect(p.chegada?.indice).toBe(36)
  })

  it('DT preso no fim da linha: fora da lista depois de chegar', () => {
    const r = RECORTES.dtPresoNoFim!
    const penultimo = r.padrao.pontos.length - 2
    const passos = simular(r, alvoDo(r, [penultimo]))
    const depois = passos.filter(
      (p) => p.leitura.instante >= instante(r.esperado[0]!.chegadaFisica) && p.leitura.sv === 1,
    )
    expect(depois.length).toBeGreaterThan(10)
    for (const p of depois) expect(p.chegada).toBeUndefined()
  })
})

describe('estimarChegadasDoGrupo', () => {
  it('calcula cada ônibus no padrão dele e fica com os 3 menores no total', () => {
    const alvos = [padrao('9202-01:0'), padrao('9202-03:0')].map((p) => alvoMini(p, [2])) // ponto 103
    const leituras = [
      leitura('A', 1500, { nl: 664 }), // 9202-01: 840 − 300 = 540 s
      leitura('B', 1500, { nl: 665 }), // 9202-03: 860 − 300 = 560 s
      leitura('C', 0, { nl: 665 }), // 860 s
      leitura('D', 0, { nl: 664 }), // 840 s
      leitura('E', 1000, { nl: 664, sv: 2 }), // outro sentido
      leitura('F', 4500, { nl: 665 }), // já passou
    ]
    const chegadas = estimarChegadasDoGrupo(alvos, leituras, memoriaVazia(), AGORA)
    expect(chegadas.map((c) => [c.veiculo, c.segundos])).toEqual([
      ['A', 540],
      ['B', 560],
      ['D', 840],
    ])
  })
})
