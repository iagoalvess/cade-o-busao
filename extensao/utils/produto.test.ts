import { describe, expect, it } from 'vitest'
import { NOME_DO_PRODUTO } from './produto'

describe('produto', () => {
  it('tem o nome que aparece no popup', () => {
    expect(NOME_DO_PRODUTO).toBe('Uai, Cadê o Busão?')
  })
})
