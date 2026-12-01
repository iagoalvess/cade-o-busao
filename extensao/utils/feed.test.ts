import { describe, expect, it } from 'vitest'
import { buscarFeed, filtroDoPadrao, lerFeedCsv, respostaParcial, type FiltroFeed } from './feed'
import { lerHorarioFeed } from './horario'
import type { DadosBH } from './tipos-dados'
import mini from './__fixtures__/bh-mini.json'

// 20 linhas reais do feed (coleta c08, 01/12/2026 11:33, docs/fase-0.md): SV 0/1/2/3/vazio, NL vazio.
const CSV = `
EV; HR; LT; LG; NV; VL; NL; DG; SV; DT
105;20261201113305;-19,928087;-43,95485;20976;0;629;240;1;9813
105;20261201113305;-20,010888;-44,013933;30959;5;3999;253;1;8070
105;20261201113305;-19,829572;-44,013367;11498;0;290;296;0;7591
105;20261201113255;-19,933047;-43,977472;21241;14;629;84;1;22582
105;20261201113256;-19,906317;-43,901758;20980;19;629;336;1;34419
105;20261201113257;-19,961195;-43,964403;20792;25;629;162;1;17203
105;20261201113257;-19,92374;-43,92661;20979;0;629;241;1;5428
105;20261201113250;-19,916918;-43,94231;10993;0;664;102;2;5968
105;20261201113303;-19,876203;-43,90736;11177;5;664;200;0;6555
105;20261201113305;-19,924467;-43,922443;11353;24;664;104;2;8856
105;20261201113253;-19,897378;-43,977573;41070;0;664;260;1;12529
105;20261201113254;-19,908062;-43,9741;10998;8;664;17;1;10666
105;20261201113259;-19,913607;-43,95031;41077;47;664;251;1;7693
105;20261201113259;-19,922483;-43,901495;40760;0;664;265;2;12623
105;20261201113304;-19,876537;-43,907035;11178;0;664;160;0;6776
105;20261201113303;-19,83861;-43,936525;32;0;;307;;
105;20261201113301;-19,871003;-44,010123;40926;0;326;347;;6789
105;20261201113305;-19,87001;-43,907272;11160;0;608;280;3;12345
105;20261201113304;-19,932305;-43,930207;41324;0;93;334;2;2775
`.trim()

const AGORA = Date.UTC(2026, 11, 1, 14, 33, 20) // 11:33:20 em Brasília
const LINHA_664_VOLTA: FiltroFeed = { nl: [664], sv: [2] }
const dados = mini as DadosBH

describe('lerHorarioFeed', () => {
  it('lê AAAAMMDDhhmmss no horário de Brasília (UTC−3)', () => {
    expect(lerHorarioFeed('20261201113305')).toBe(Date.UTC(2026, 11, 1, 14, 33, 5))
  })
  it('recusa texto que não é data', () => {
    expect(lerHorarioFeed('2026120111330')).toBeNull()
    expect(lerHorarioFeed('20261301113305')).toBeNull()
  })
})

describe('lerFeedCsv', () => {
  it('guarda só os ônibus da linha e do sentido pedidos, com decimal em vírgula', () => {
    const r = lerFeedCsv(CSV, LINHA_664_VOLTA, AGORA)
    if (!r.ok) throw new Error(r.detalhe)
    expect(r.leituras.map((l) => l.veiculo).toSorted()).toEqual(['10993', '11353', '40760'])
    expect(r.daLinha).toBe(8)
    expect(r.leituras.find((l) => l.veiculo === '11353')).toMatchObject({
      nl: 664,
      sv: 2,
      distancia: 8856,
      lat: -19.924467,
      instante: Date.UTC(2026, 11, 1, 14, 33, 5),
    })
  })

  it('ignora SV que não é 1 nem 2 mesmo quando o filtro aceita os dois', () => {
    const r = lerFeedCsv(CSV, { nl: [664, 608, 326], sv: [1, 2] }, AGORA)
    if (!r.ok) throw new Error(r.detalhe)
    expect(r.leituras).toHaveLength(6)
    expect(r.leituras.every((l) => l.sv === 1 || l.sv === 2)).toBe(true)
  })

  it('descarta HR com mais de 3 min e conta como sem sinal', () => {
    const r = lerFeedCsv(CSV, LINHA_664_VOLTA, AGORA + 4 * 60_000)
    expect(r).toMatchObject({ ok: true, leituras: [], semSinal: 3 })
  })

  it('retorna erro de formato quando vem outra coisa (ex.: página de bloqueio)', () => {
    const r = lerFeedCsv('<html><title>Acesso Bloqueado</title></html>', LINHA_664_VOLTA, AGORA)
    expect(r).toMatchObject({ ok: false, erro: 'formato' })
  })

  it('conta todas as linhas de ônibus do CSV, antes do filtro', () => {
    const tres = CSV.split('\n').slice(0, 4).join('\n')
    expect(lerFeedCsv(tres, LINHA_664_VOLTA, AGORA)).toMatchObject({ ok: true, totalLinhas: 3, leituras: [] })
    expect(lerFeedCsv(CSV, LINHA_664_VOLTA, AGORA)).toMatchObject({ totalLinhas: 19 })
  })
})

describe('respostaParcial', () => {
  it('é parcial abaixo de 90% da mediana das últimas respostas boas', () => {
    expect(respostaParcial(1200, [2580, 2590, 2575])).toBe(true)
    expect(respostaParcial(2400, [2580, 2590, 2575])).toBe(false)
  })

  it('sem histórico, é parcial com menos de 1.500 linhas', () => {
    expect(respostaParcial(1499, [])).toBe(true)
    expect(respostaParcial(2580, [])).toBe(false)
  })
})

describe('buscarFeed', () => {
  it('transforma HTTP 403 em erro tipado', async () => {
    const falso = (async () => new Response('bloqueado', { status: 403 })) as typeof fetch
    expect(await buscarFeed(LINHA_664_VOLTA, AGORA, falso)).toEqual({
      ok: false,
      erro: 'http',
      detalhe: 'HTTP 403',
    })
  })
  it('transforma falha de rede em erro tipado', async () => {
    const falso = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch
    expect(await buscarFeed(LINHA_664_VOLTA, AGORA, falso)).toMatchObject({ ok: false, erro: 'rede' })
  })
})

const padrao = (id: string) => dados.padroes.find((p) => p.id === id)!

describe('filtroDoPadrao', () => {
  it('sentido 0 → SV 1, sentido 1 → SV 2', () => {
    expect(filtroDoPadrao(padrao('9202-01:0'), dados.padroes).sv).toEqual([1])
    expect(filtroDoPadrao(padrao('9202-01:1'), dados.padroes).sv).toEqual([2])
  })
  it('linha de sentido único aceita SV 1 e 2', () => {
    expect(filtroDoPadrao(padrao('4103-01:0'), dados.padroes)).toEqual({ nl: [629], sv: [1, 2] })
  })
})
