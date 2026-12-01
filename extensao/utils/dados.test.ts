import { describe, expect, it } from 'vitest'
import { RECORTES } from './__fixtures__/recortes'
import { buscarPontos, indicesDoPonto, linhasDoPonto } from './dados'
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

const ids = (ponto: string) => linhasDoPonto(dados, ponto).map((o) => [o.chave, o.padroes.map((p) => p.id)])

describe('linhasDoPonto', () => {
  it('junta as sublinhas de mesma linha e sentido num item só', () => {
    expect(ids('102')).toEqual([
      ['4103:0', ['4103-01:0']],
      ['9202:0', ['9202-01:0', '9202-03:0']],
      ['9202:1', ['9202-01:1']],
    ])
    expect(linhasDoPonto(dados, '102')[1]).toMatchObject({
      numero: '9202',
      nome: 'Pompéia / Jardim América',
      destino: 'Jardim América',
    })
  })

  it('não conta o padrão que termina no ponto', () => {
    expect(ids('105')).toEqual([['9202:1', ['9202-01:1']]])
  })
})

describe('indicesDoPonto', () => {
  it('lista todas as ocorrências do ponto no padrão (ponto repetido)', () => {
    expect(indicesDoPonto(RECORTES.pontoRepetido!.padrao, '14788481')).toEqual([8, 36])
  })

  it('ignora o último ponto quando ele é igual ao primeiro (circular)', () => {
    const circular = dados.padroes.find((p) => p.id === '4103-01:0')!
    expect(indicesDoPonto(circular, '106')).toEqual([0])
  })
})
