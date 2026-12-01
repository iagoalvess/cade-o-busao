import { describe, expect, it } from 'vitest'
import { migrarConfiguracaoV1 } from './armazenamento'

describe('migrarConfiguracaoV1', () => {
  it('transforma o padrão único da versão 1 numa lista de 1', () => {
    const antiga = { pontoId: '103', padraoId: '9202-01:0', caminhadaMin: 6, horarioHabitual: '18:00' }
    expect(migrarConfiguracaoV1(antiga)).toEqual({
      pontoId: '103',
      padraoIds: ['9202-01:0'],
      caminhadaMin: 6,
      horarioHabitual: '18:00',
    })
  })

  it('mantém a configuração nova e o vazio', () => {
    const nova = { pontoId: '103', padraoIds: ['a', 'b'], caminhadaMin: 6, horarioHabitual: null }
    expect(migrarConfiguracaoV1(nova)).toBe(nova)
    expect(migrarConfiguracaoV1(null)).toBeNull()
  })
})
