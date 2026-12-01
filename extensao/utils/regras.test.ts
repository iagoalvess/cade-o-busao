import { describe, expect, it } from 'vitest'
import type { Chegada } from './eta'
import {
  aoAbrirPopup,
  aoParar,
  atualizarAlvo,
  classificarSituacao,
  coresDoBadge,
  decidirAcompanhamento,
  proximoInicioHabitual,
  quemNotificar,
  textoBadge,
  textoNotificacao,
} from './regras'

const br = (h: number, m: number) => Date.UTC(2026, 11, 1, h + 3, m) // horário de Brasília
const chegada = (veiculo: string, segundos: number): Chegada => ({
  veiculo,
  segundos,
  metros: 1000,
  base: 'perfil',
  corrigido: false,
})
const semManual = { ate: null, habitualParadoAte: null }

describe('decidirAcompanhamento', () => {
  it('no horário habitual, acompanha de 30 min antes até 1 h depois', () => {
    expect(decidirAcompanhamento('18:00', semManual, br(17, 29)).ativo).toBe(false)
    expect(decidirAcompanhamento('18:00', semManual, br(17, 30))).toEqual({
      ativo: true,
      motivo: 'habitual',
      ate: br(19, 0),
    })
    expect(decidirAcompanhamento('18:00', semManual, br(19, 0)).ativo).toBe(false)
  })

  it('a janela pode passar da meia-noite', () => {
    expect(decidirAcompanhamento('00:10', semManual, br(23, 50)).ativo).toBe(true)
  })

  it('o acompanhamento ligado ao abrir vale até o fim marcado', () => {
    const manual = { ate: br(12, 30), habitualParadoAte: null }
    expect(decidirAcompanhamento(null, manual, br(12, 0))).toEqual({
      ativo: true,
      motivo: 'manual',
      ate: br(12, 30),
    })
    expect(decidirAcompanhamento(null, manual, br(12, 30)).ativo).toBe(false)
  })
})

describe('abrir e parar', () => {
  const parado = { ate: null, alvo: null, habitualParadoAte: null }

  it('abrir o popup liga o acompanhamento por 30 min', () => {
    const estado = aoAbrirPopup(parado, br(12, 0))
    expect(estado).toEqual({ ate: br(12, 30), alvo: null, habitualParadoAte: null })
    expect(decidirAcompanhamento(null, estado, br(12, 29)).ativo).toBe(true)
    expect(decidirAcompanhamento(null, estado, br(12, 31)).ativo).toBe(false)
  })

  it('abrir de novo estende para agora + 30 min e segue o mesmo ônibus', () => {
    const ligado = { ate: br(12, 20), alvo: { veiculo: 'A', segundos: 300 }, habitualParadoAte: null }
    expect(aoAbrirPopup(ligado, br(12, 10))).toEqual({ ...ligado, ate: br(12, 40) })
  })

  it('parar desliga até a próxima abertura, inclusive a janela habitual em curso', () => {
    const ligado = aoAbrirPopup(parado, br(17, 50))
    const acompanhamento = decidirAcompanhamento('18:00', ligado, br(18, 0))
    const depoisDeParar = aoParar(acompanhamento)
    expect(decidirAcompanhamento('18:00', depoisDeParar, br(18, 10)).ativo).toBe(false)
    expect(decidirAcompanhamento('18:00', aoAbrirPopup(depoisDeParar, br(18, 20)), br(18, 20)).ativo).toBe(
      true,
    )
  })

  it('o horário habitual volta sozinho no dia seguinte, sem abrir', () => {
    const depoisDeParar = aoParar(decidirAcompanhamento('18:00', semManual, br(18, 0)))
    expect(decidirAcompanhamento('18:00', depoisDeParar, br(18, 0) + 24 * 3600_000).ativo).toBe(true)
  })
})

describe('proximoInicioHabitual', () => {
  it('é 30 min antes do horário, hoje ou amanhã', () => {
    expect(proximoInicioHabitual('18:00', br(12, 0))).toBe(br(17, 30))
    expect(proximoInicioHabitual('18:00', br(17, 45))).toBe(br(17, 30) + 24 * 3600_000)
    expect(proximoInicioHabitual(null, br(12, 0))).toBeNull()
  })
})

describe('atualizarAlvo', () => {
  it('segue o mesmo ônibus e dá como passado quando ele some perto do ponto', () => {
    expect(atualizarAlvo(null, [chegada('A', 300)])).toEqual({
      alvo: { veiculo: 'A', segundos: 300 },
      passou: false,
    })
    expect(atualizarAlvo({ veiculo: 'A', segundos: 60 }, [chegada('B', 600)])).toEqual({
      alvo: null,
      passou: true,
    })
  })

  it('se o alvo some longe do ponto (sinal), passa a seguir o próximo', () => {
    expect(atualizarAlvo({ veiculo: 'A', segundos: 900 }, [chegada('B', 600)])).toEqual({
      alvo: { veiculo: 'B', segundos: 600 },
      passou: false,
    })
  })
})

describe('classificarSituacao', () => {
  const lido = { ok: true as const, leituras: [], daLinha: 3, semSinal: 0 }
  it('separa os estados da tela', () => {
    expect(classificarSituacao({ ok: false, erro: 'http', detalhe: 'HTTP 403' }, []).tipo).toBe('fora-do-ar')
    expect(classificarSituacao(lido, [chegada('A', 60)]).tipo).toBe('chegadas')
    expect(classificarSituacao({ ...lido, daLinha: 0 }, []).tipo).toBe('fora-de-operacao')
    expect(classificarSituacao({ ...lido, semSinal: 2 }, []).tipo).toBe('sem-sinal')
    expect(classificarSituacao(lido, []).tipo).toBe('nenhum-a-caminho')
  })
})

describe('textoBadge', () => {
  it('mostra os minutos do próximo, "já" com menos de 1 min e "?" em erro', () => {
    expect(textoBadge({ tipo: 'chegadas', chegadas: [chegada('A', 240)] })).toBe('4')
    expect(textoBadge({ tipo: 'chegadas', chegadas: [chegada('A', 720)] })).toBe('12')
    expect(textoBadge({ tipo: 'chegadas', chegadas: [chegada('A', 59)] })).toBe('já')
    expect(textoBadge({ tipo: 'fora-do-ar', detalhe: '' })).toBe('?')
  })
})

describe('quemNotificar', () => {
  it('avisa quem chega em até caminhada + 2 min, uma vez por ônibus', () => {
    const chegadas = [chegada('A', 400), chegada('B', 600)]
    expect(quemNotificar(chegadas, 6, {}).map((c) => c.veiculo)).toEqual(['A'])
    expect(quemNotificar(chegadas, 6, { A: br(12, 0) })).toEqual([])
  })

  it('monta o texto do aviso', () => {
    expect(textoNotificacao('9202', 480)).toBe('Linha 9202 chega em 8 min. Hora de sair!')
  })
})

describe('coresDoBadge', () => {
  it('cinza quando o feed cai ou não há sinal, âmbar no resto', () => {
    expect(coresDoBadge({ tipo: 'fora-do-ar', detalhe: '' }).fundo).toBe('#A7A59D')
    expect(coresDoBadge({ tipo: 'sem-sinal' }).fundo).toBe('#A7A59D')
    expect(coresDoBadge({ tipo: 'chegadas', chegadas: [chegada('A', 240)] }).fundo).toBe('#FFB020')
  })
})
