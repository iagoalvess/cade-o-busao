import { describe, expect, it } from 'vitest'
import { buscarPontos, linhasDoPonto } from './dados'
import type { DadosBH } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

const dados = mini as DadosBH

describe('buscarPontos', () => {
  it('acha por trecho, sem acento e sem diferenciar maiúsculas', () => {
    expect(buscarPontos(dados.pontos, 'PRACA sete').map((p) => p.id)).toEqual(['104'])
    expect(buscarPontos(dados.pontos, 'afonso 1500').map((p) => p.id)).toEqual(['102'])
  })

  it('respeita o limite e ignora termo curto', () => {
    expect(buscarPontos(dados.pontos, 'av', 1)).toHaveLength(1)
    expect(buscarPontos(dados.pontos, 'a')).toEqual([])
  })
})

describe('linhasDoPonto', () => {
  it('lista os padrões que passam no ponto, sem o padrão que termina nele', () => {
    expect(linhasDoPonto(dados, '105').map((o) => o.padrao.id)).toEqual(['9202-01:1'])
    expect(linhasDoPonto(dados, '102').map((o) => o.padrao.id)).toEqual([
      '4103-01:0',
      '9202-01:0',
      '9202-01:1',
    ])
  })
})
