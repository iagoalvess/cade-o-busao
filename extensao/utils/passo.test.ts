import { describe, expect, it } from 'vitest'
import { memoriaVazia, type AlvoDoGrupo } from './eta'
import { filtroDoPadrao, type FeedLido, type LeituraOnibus } from './feed'
import { passoDoCiclo, type EstadoDoCiclo } from './passo'
import type { DadosBH, Padrao } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

const dados = mini as DadosBH
const IDA = dados.padroes.find((p) => p.id === '9202-01:0') as Padrao
const AGORA = Date.UTC(2026, 11, 1, 14, 33) // 11:33 em Brasília
const alvos: AlvoDoGrupo[] = [
  { padrao: IDA, indices: [3], ponto: { lat: 0, lon: 0 }, filtro: filtroDoPadrao(IDA, dados.padroes) },
]
const onibus: LeituraOnibus = {
  veiculo: 'A',
  nl: 664,
  sv: 1,
  distancia: 1500,
  instante: AGORA,
  lat: -19.9,
  lon: -43.9,
  velocidade: 20,
}
const feed = (totalLinhas: number): FeedLido => ({
  ok: true,
  leituras: [onibus],
  daLinha: 1,
  semSinal: 0,
  totalLinhas,
})
const estado: EstadoDoCiclo = {
  memoria: memoriaVazia(),
  totais: [2580, 2590, 2575],
  // acompanhando e seguindo o A, que estava a 2 min
  manual: {
    ate: AGORA + 30 * 60_000,
    alvo: { veiculo: 'A', segundos: 120, padraoId: IDA.id, indice: 3, vistoEm: AGORA - 30_000 },
    habitualParadoAte: null,
  },
  notificados: {},
}
const opcoes = { caminhadaMin: 15, acompanhando: true }

describe('passoDoCiclo', () => {
  it('resposta parcial do feed é descartada sem efeito colateral', () => {
    const antes = structuredClone(estado)
    const r = passoDoCiclo(estado, alvos, feed(1200), AGORA, opcoes)
    expect(r).toEqual({ descartado: true, estado, situacao: null, avisar: [], alvoSemSinal: false })
    expect(r.estado).toBe(estado)
    expect(estado).toEqual(antes)
  })

  it('resposta completa atualiza memória, totais, alvo e aviso', () => {
    const r = passoDoCiclo(estado, alvos, feed(2570), AGORA, opcoes)
    expect(r.descartado).toBe(false)
    expect(r.situacao?.tipo).toBe('chegadas')
    expect(r.estado.totais).toEqual([2580, 2590, 2575, 2570])
    expect(r.estado.memoria.veiculos.A?.dt).toBe(1500)
    expect(r.estado.manual.alvo).toMatchObject({ veiculo: 'A', segundos: 960 })
    expect(r.avisar.map((c) => c.veiculo)).toEqual(['A']) // 960 × 0,85 = 816 s ≤ 17 min
    expect(r.estado.notificados.A).toBe(AGORA)
  })
})
