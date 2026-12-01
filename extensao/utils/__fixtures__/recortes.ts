// Lê os recortes reais do feed de dados/fixtures/ (README lá) e simula a extensão leitura a leitura.
import chegadaNormal from '../../../dados/fixtures/chegada-normal.json'
import dtPresoNoFim from '../../../dados/fixtures/dt-preso-no-fim.json'
import dtRecuaMuito from '../../../dados/fixtures/dt-recua-muito.json'
import dtRecuaPouco from '../../../dados/fixtures/dt-recua-pouco.json'
import paradoNoPonto from '../../../dados/fixtures/parado-no-ponto.json'
import pontoRepetido from '../../../dados/fixtures/ponto-repetido.json'
import someAntesDeChegar from '../../../dados/fixtures/some-antes-de-chegar.json'
import terminalDtZero from '../../../dados/fixtures/terminal-dt-zero.json'
import {
  atualizarMemoria,
  estimarChegadasDoGrupo,
  memoriaVazia,
  type AlvoDoGrupo,
  type Chegada,
  type MemoriaEta,
} from '../eta'
import type { LeituraOnibus } from '../feed'
import { lerHorarioFeed } from '../horario'
import type { Padrao } from '../tipos-dados'

export interface Esperado {
  ponto: string
  indicePonto: number
  distPonto: number
  chegadaFisica: string
  saidaFisica: string
  dtCruzaDist: string
}

export interface Recorte {
  caso: string
  veiculo: string
  padrao: Padrao & { coords: number[][] }
  leituras: (string | number)[][]
  esperado: Esperado[]
  /** só nos recortes do pico: [hora da coleta, HR do ônibus nela ou null se ele não veio] (respostas completas) */
  coletas?: [string, string | null][]
}

export const RECORTES = {
  chegadaNormal,
  dtPresoNoFim,
  dtRecuaMuito,
  dtRecuaPouco,
  paradoNoPonto,
  pontoRepetido,
  someAntesDeChegar,
  terminalDtZero,
} as unknown as Record<string, Recorte>

export const instante = (hr: string): number => lerHorarioFeed(hr) ?? Number.NaN

export function leiturasDo(recorte: Recorte): LeituraOnibus[] {
  return recorte.leituras.map(([hr, nv, nl, sv, dt, lat, lon, vl]) => ({
    instante: instante(String(hr)),
    veiculo: String(nv),
    nl: Number(nl),
    sv: Number(sv) as 1 | 2,
    distancia: Number(dt),
    lat: Number(lat),
    lon: Number(lon),
    velocidade: Number(vl),
  }))
}

/** O ponto `indices[0]` do recorte como alvo de um grupo de um padrão só. */
export function alvoDo(recorte: Recorte, indices: number[]): AlvoDoGrupo {
  const [lat, lon] = recorte.padrao.coords[indices[0] ?? 0] ?? [0, 0]
  return {
    padrao: recorte.padrao,
    indices,
    ponto: { lat: lat ?? 0, lon: lon ?? 0 },
    filtro: { nl: recorte.padrao.nl, sv: [1, 2] },
  }
}

export interface Passo {
  agora: number
  leitura: LeituraOnibus
  memoria: MemoriaEta
  chegada: Chegada | undefined
  passou: number[]
}

/**
 * Uma consulta por leitura, 20 s depois do HR (a idade típica no feed). Com frenteMs, um
 * ônibus "da frente" refaz o mesmo trajeto real tanto antes, e o D30 aprende com ele.
 */
export function simular(recorte: Recorte, alvo: AlvoDoGrupo, frenteMs = 0): Passo[] {
  const proprias = leiturasDo(recorte)
  const frente = frenteMs
    ? proprias.map((l) => ({ ...l, veiculo: 'frente', instante: l.instante - frenteMs }))
    : []
  let memoria = memoriaVazia()
  const passos: Passo[] = []
  for (const leitura of [...frente, ...proprias].toSorted((a, b) => a.instante - b.instante)) {
    const agora = leitura.instante + 20_000
    memoria = atualizarMemoria(memoria, [alvo], [leitura], agora)
    if (leitura.veiculo === 'frente') continue
    const [chegada] = estimarChegadasDoGrupo([alvo], [leitura], memoria, agora)
    passos.push({ agora, leitura, memoria, chegada, passou: memoria.veiculos[leitura.veiculo]?.passou ?? [] })
  }
  return passos
}
