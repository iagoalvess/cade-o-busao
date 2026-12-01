import { describe, expect, it } from 'vitest'
import { atualizarHistorico, estimarChegadas, estimarChegadasDoGrupo, type Posicao } from './eta'
import { filtroDoPadrao, type LeituraOnibus } from './feed'
import type { DadosBH, Padrao } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

const dados = mini as DadosBH
const padrao = (id: string): Padrao => dados.padroes.find((p) => p.id === id)!
const IDA = padrao('9202-01:0') // dist [0, 1500, 4000, 6000, 9000]; perfil 09:00–24:00 t [0, 300, 840, 1260, 1800]
const PONTO = 3 // dist 6000, t 1260
const br = (h: number, m: number) => Date.UTC(2026, 11, 1, h + 3, m) // horário de Brasília
const AGORA = br(11, 33)
const onibus = (veiculo: string, distancia: number, instante = AGORA): Posicao => ({
  veiculo,
  distancia,
  instante,
})

describe('estimarChegadas', () => {
  it('usa a diferença dos tempos programados, interpolando a posição do ônibus', () => {
    const [primeiro, segundo] = estimarChegadas(IDA, PONTO, [onibus('A', 1500), onibus('B', 2750)], {}, AGORA)
    // B: 300 + 0,5 × 540 = 570 s programados → 1260 − 570
    expect(primeiro).toMatchObject({ veiculo: 'B', segundos: 690 })
    expect(segundo).toMatchObject({
      veiculo: 'A',
      segundos: 960,
      metros: 4500,
      base: 'perfil',
      corrigido: false,
    })
  })

  it('ignora quem já passou pelo ponto e devolve no máximo 3, do mais perto ao mais longe', () => {
    const leituras = [0, 500, 1000, 1500, 6000, 7000].map((d, i) => onibus(`V${i}`, d))
    const chegadas = estimarChegadas(IDA, PONTO, leituras, {}, AGORA)
    expect(chegadas.map((c) => c.veiculo)).toEqual(['V3', 'V2', 'V1'])
  })

  it('desconta o tempo desde a leitura (HR)', () => {
    const [c] = estimarChegadas(IDA, PONTO, [onibus('A', 1500, AGORA - 30_000)], {}, AGORA)
    expect(c?.segundos).toBe(930)
  })

  it('corrige pela razão de atraso recente do próprio ônibus', () => {
    // andou de 0 a 1500 m em 240 s; o programado era 300 s → razão 0,8
    const historico = { A: [{ distancia: 0, instante: AGORA - 240_000 }] }
    const [c] = estimarChegadas(IDA, PONTO, [onibus('A', 1500)], historico, AGORA)
    expect(c).toMatchObject({ segundos: 768, corrigido: true })
  })

  it('sem perfil na faixa horária, usa 15 km/h', () => {
    const madrugada = br(3, 0)
    const [c] = estimarChegadas(IDA, PONTO, [onibus('A', 1500, madrugada)], {}, madrugada)
    expect(c?.base).toBe('reserva')
    expect(c?.segundos).toBeCloseTo(1080) // 4500 m ÷ 4,1667 m/s
  })

  it('padrão sem perfis usa 15 km/h', () => {
    const [c] = estimarChegadas(padrao('4103-01:0'), 1, [onibus('A', 3500)], {}, AGORA)
    expect(c?.base).toBe('reserva')
    expect(c?.segundos).toBeCloseTo(1440) // 6000 m
  })
})

describe('atualizarHistorico', () => {
  it('acrescenta a leitura nova e zera o histórico quando o DT recomeça (viagem nova)', () => {
    const antes = { A: [{ distancia: 8000, instante: AGORA - 60_000 }] }
    expect(atualizarHistorico(antes, [onibus('A', 100)], AGORA)).toEqual({
      A: [{ distancia: 100, instante: AGORA }],
    })
    expect(atualizarHistorico(antes, [onibus('A', 8400)], AGORA).A).toHaveLength(2)
  })
})

describe('estimarChegadasDoGrupo', () => {
  it('calcula cada ônibus no padrão dele e fica com os 3 menores no total', () => {
    const grupo = [padrao('9202-01:0'), padrao('9202-03:0')] // ponto 103: índice 2 nos dois
    const alvos = grupo.map((p) => ({ padrao: p, indicePonto: 2, filtro: filtroDoPadrao(p, dados.padroes) }))
    const leitura = (veiculo: string, nl: number, sv: 1 | 2, distancia: number): LeituraOnibus => ({
      veiculo,
      nl,
      sv,
      distancia,
      instante: AGORA,
      lat: 0,
      lon: 0,
      velocidade: 0,
    })
    const leituras = [
      leitura('A', 664, 1, 1500), // 9202-01: 840 − 300 = 540 s
      leitura('B', 665, 1, 1500), // 9202-03: 860 − 300 = 560 s
      leitura('C', 665, 1, 0), // 860 s
      leitura('D', 664, 1, 0), // 840 s
      leitura('E', 664, 2, 1000), // outro sentido
      leitura('F', 665, 1, 4500), // já passou
    ]
    const chegadas = estimarChegadasDoGrupo(alvos, leituras, {}, AGORA)
    expect(chegadas.map((c) => [c.veiculo, c.segundos])).toEqual([
      ['A', 540],
      ['B', 560],
      ['D', 840],
    ])
  })
})
