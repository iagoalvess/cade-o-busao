// Um ciclo de consulta, sem efeitos: recebe o estado guardado e a resposta do feed e devolve o novo
// estado, a situação da tela e quem avisar. ciclo.ts só lê e grava em volta disto.
import {
  atualizarMemoria,
  estimarChegadasDoGrupo,
  type AlvoDoGrupo,
  type Chegada,
  type MemoriaEta,
} from './eta'
import { respostaParcial, type ResultadoFeed } from './feed'
import { PARAMETROS_ETA } from './parametros'
import {
  atualizarAlvo,
  classificarSituacao,
  podarNotificados,
  quemNotificar,
  type EstadoDoManual,
  type Notificados,
  type Situacao,
} from './regras'

export interface EstadoDoCiclo {
  memoria: MemoriaEta
  /** total de linhas das últimas respostas boas do feed */
  totais: number[]
  manual: EstadoDoManual
  notificados: Notificados
}

export interface ResultadoDoPasso {
  /** resposta parcial do feed: o ciclo não conta (estado devolvido é o mesmo objeto) */
  descartado: boolean
  estado: EstadoDoCiclo
  situacao: Situacao | null
  /** ônibus a avisar agora (já marcados em `estado.notificados`) */
  avisar: Chegada[]
  /** o ônibus seguido sumiu sem passar há mais de 60 s */
  alvoSemSinal: boolean
}

export function passoDoCiclo(
  estado: EstadoDoCiclo,
  alvos: readonly AlvoDoGrupo[],
  feed: ResultadoFeed,
  agora: number,
  opcoes: { caminhadaMin: number; acompanhando: boolean },
): ResultadoDoPasso {
  if (!feed.ok) {
    return {
      descartado: false,
      estado,
      situacao: classificarSituacao(feed, []),
      avisar: [],
      alvoSemSinal: false,
    }
  }
  // Caso 2.4: resposta pela metade. É como se o ciclo não existisse.
  if (respostaParcial(feed.totalLinhas, estado.totais)) {
    return { descartado: true, estado, situacao: null, avisar: [], alvoSemSinal: false }
  }

  const memoria = atualizarMemoria(estado.memoria, alvos, feed.leituras, agora)
  const chegadas = estimarChegadasDoGrupo(alvos, feed.leituras, memoria, agora)
  const totais = [...estado.totais, feed.totalLinhas].slice(-PARAMETROS_ETA.respostasNaMediana)

  let manual = estado.manual
  let alvoSemSinal = false
  if (manual.ate !== null && manual.ate > agora) {
    const r = atualizarAlvo(manual.alvo, chegadas, memoria, agora)
    manual = { ...manual, ate: r.passou ? null : manual.ate, alvo: r.alvo }
    alvoSemSinal = r.semSinal
  }

  const notificados = podarNotificados(estado.notificados, agora)
  const avisar = opcoes.acompanhando ? quemNotificar(chegadas, opcoes.caminhadaMin, notificados) : []
  for (const c of avisar) notificados[c.veiculo] = agora

  return {
    descartado: false,
    estado: { memoria, totais, manual, notificados },
    situacao: classificarSituacao(feed, chegadas),
    avisar,
    alvoSemSinal,
  }
}
