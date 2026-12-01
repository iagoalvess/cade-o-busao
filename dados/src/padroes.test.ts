import { describe, expect, it } from 'vitest'
import { lerBdlinha } from './bdlinha.ts'
import { type ParadaLida, chaveSequencia, lerCsv, resumirViagem, segundos } from './gtfs.ts'
import {
  type Sequencia,
  type ViagemGtfs,
  associarNl,
  distPelaShape,
  montarDados,
  montarPadroes,
} from './padroes.ts'

// GTFS mínimo: rota 9202, sublinha 01, sentido 0. Três viagens no shape A (pontos P1-P2-P3),
// uma no shape B (P1-P3). A representativa tem que ser a do shape A.
const TRIPS = `route_id,service_id,trip_id,trip_headsign,trip_short_name,direction_id,shape_id
r1,s,t1,Jardim América,01 ,0,A
r1,s,t2,Jardim América,01,0,A
r1,s,t3,Jardim América,01,0,A
r1,s,t4,Jardim América,01,0,B`

const STOP_TIMES = `trip_id,arrival_time,departure_time,stop_id,stop_sequence,shape_dist_traveled
t1,07:00:00,07:00:00,P1,1,0.0
t1,07:05:00,07:05:00,P2,2,1.5
t1,07:12:00,07:12:00,P3,3,3.25
t2,07:30:00,07:30:00,P1,1,0.0
t2,07:37:00,07:37:00,P2,2,1.5
t2,07:46:00,07:46:00,P3,3,3.25
t3,23:00:00,23:00:00,P1,1,0.0
t3,23:04:00,23:04:00,P2,2,1.5
t3,23:08:00,23:08:00,P3,3,3.25
t4,08:00:00,08:00:00,P1,1,0.0
t4,08:10:00,08:10:00,P3,2,3.0`

const STOPS = `stop_id,stop_name,stop_lat,stop_lon
P1,"Avenida Amazonas, 100",-19.9234567,-43.9456789
P2,Rua B 2,-19.9,-43.9
P3,Rua C 3,-19.8,-43.8`

const BDLINHA = `NumeroLinha;Linha;Nome
628;9202;POMPEIA/JARDIM AMERICA
1;9202-01;POMPEIA/JARDIM AMERICA
2;9202-02;DESVIO
3;9999-01;USO INTERNO`

function montar() {
  const viagens = new Map<string, ViagemGtfs>(
    lerCsv(TRIPS).map((t) => [
      t.trip_id ?? '',
      {
        tripId: t.trip_id ?? '',
        rota: '9202',
        sufixo: (t.trip_short_name ?? '').trim(),
        sentido: t.direction_id === '1' ? 1 : 0,
        shapeId: t.shape_id ?? '',
        destino: t.trip_headsign ?? '',
      },
    ]),
  )
  const porViagem = new Map<string, ParadaLida[]>()
  for (const st of lerCsv(STOP_TIMES)) {
    const lista = porViagem.get(st.trip_id ?? '') ?? []
    lista.push({
      stopId: st.stop_id ?? '',
      chegada: segundos(st.arrival_time ?? ''),
      distKm: Number(st.shape_dist_traveled),
    })
    porViagem.set(st.trip_id ?? '', lista)
  }
  const sequencias = new Map<string, Sequencia>()
  const resumos = [...porViagem].map(([tripId, paradas]) => {
    const shape = viagens.get(tripId)?.shapeId ?? ''
    sequencias.set(
      chaveSequencia(
        shape,
        paradas.map((p) => p.stopId),
      ),
      {
        pontos: paradas.map((p) => p.stopId),
        distKm: paradas.map((p) => p.distKm),
      },
    )
    return resumirViagem(tripId, shape, paradas)
  })
  return montarPadroes(viagens, resumos, sequencias, { global: 0.976, porPadrao: {} })
}

describe('distPelaShape', () => {
  // Shape reta de 0 a 3 km, um ponto por km (0,009° ≈ 1 km de latitude).
  const shape = [0, 1, 2, 3].map((km) => ({ lat: -19.9 + km * 0.009, lon: -43.9, km }))

  it('projeta cada ponto na shape, sempre para a frente', () => {
    const pontos = [0.1, 1.9, 3].map((km) => ({ lat: -19.9 + km * 0.009, lon: -43.9001 }))
    expect(distPelaShape(pontos, shape)).toEqual([0, 2, 3])
  })
})

describe('montarPadroes', () => {
  it('escolhe a viagem do shape mais comum e calibra a distância', () => {
    const [padrao, ...resto] = montar()
    expect(resto).toHaveLength(0)
    expect(padrao).toMatchObject({
      id: '9202-01:0',
      linha: '9202',
      sublinha: '9202-01',
      sentido: 0,
      destino: 'Jardim América',
      fator: 0.976,
      pontos: ['P1', 'P2', 'P3'],
      // 1,5 km × 1000 × 0,976 = 1464; 3,25 km → 3172
      dist: [0, 1464, 3172],
    })
  })

  it('grava a mediana por faixa horária e omite faixa sem viagem', () => {
    const [padrao] = montar()
    // 06–09: t1 (0, 300, 720) e t2 (0, 420, 960) → mediana de dois = média
    // 19–24: só t3. A viagem do shape B (08:00) não entra nos perfis.
    expect(padrao?.perfis).toEqual([
      { faixa: [360, 540], t: [0, 360, 840] },
      { faixa: [1140, 1440], t: [0, 240, 480] },
    ])
  })

  it('liga os NL da bdlinha e monta o contrato só com o que é usado', () => {
    const padroes = montar()
    const { semPadrao, reserva } = associarNl(padroes, lerBdlinha(BDLINHA))
    // 9202-02 não existe no GTFS: vai para a sublinha principal (reserva)
    expect(padroes[0]?.nl).toEqual([1, 2])
    expect(reserva.map((b) => b.nl)).toEqual([2])
    expect(semPadrao.map((s) => s.motivo)).toEqual(['linha mãe sem sufixo', 'uso interno (9999)'])

    const stops = new Map(lerCsv(STOPS).map((s) => [s.stop_id ?? '', s]))
    const rotas = new Map([['9202', { route_long_name: 'Pompéia/Jardim América', route_color: '012841' }]])
    const dados = montarDados('v1', '2026-12-01T00:00:00.000Z', padroes, stops, rotas)
    expect(dados.pontos[0]).toEqual({
      id: 'P1',
      nome: 'Avenida Amazonas, 100',
      lat: -19.92346,
      lon: -43.94568,
    })
    expect(dados.linhas).toEqual([{ numero: '9202', nome: 'Pompéia/Jardim América', cor: '012841' }])
    expect(dados.padroes[0]).not.toHaveProperty('viagens')
  })
})
