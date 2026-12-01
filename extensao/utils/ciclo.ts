// Uma rodada de consulta: feed → tempo → ícone e alarme. Usada pelo service worker e pelo popup.
import { browser } from 'wxt/browser'
import {
  configuracao,
  estadoManual,
  memoriaEta,
  recorte as recorteItem,
  totaisFeed,
  ultimaConsulta,
  type UltimaConsulta,
} from './armazenamento'
import { alvosDoRecorte, carregarDados, garantirRecorte } from './dados'
import { buscarFeed } from './feed'
import { passoDoCiclo } from './passo'
import { VERSAO_DADOS } from './versao-dados'
import {
  coresDoBadge,
  aoAbrirPopup,
  aoParar,
  decidirAcompanhamento,
  proximoInicioHabitual,
  textoBadge,
  type Acompanhamento,
} from './regras'

export const ALARME_ACOMPANHAR = 'acompanhar'
export const ALARME_DESPERTAR = 'despertar'

/** Liga o alarme de 30 s só enquanto acompanha; fora disso, agenda o despertar do horário habitual. */
export async function sincronizarAlarmes(agora = Date.now()): Promise<Acompanhamento> {
  const config = await configuracao.getValue()
  const acompanhamento = await acompanhamentoAtual(agora)

  if (acompanhamento.ativo) {
    const existente = await browser.alarms.get(ALARME_ACOMPANHAR)
    if (!existente)
      await browser.alarms.create(ALARME_ACOMPANHAR, { periodInMinutes: 0.5, delayInMinutes: 0.5 })
  } else {
    await browser.alarms.clear(ALARME_ACOMPANHAR)
    await browser.action.setBadgeText({ text: '' })
  }

  const despertar = config ? proximoInicioHabitual(config.horarioHabitual, agora) : null
  if (despertar === null) await browser.alarms.clear(ALARME_DESPERTAR)
  else await browser.alarms.create(ALARME_DESPERTAR, { when: despertar })

  return acompanhamento
}

/** Abrir o popup: liga (ou estende) o acompanhamento por 1 h e religa o alarme. */
export async function ligarAoAbrir(agora = Date.now()): Promise<void> {
  if (!(await configuracao.getValue())) return
  await estadoManual.setValue(aoAbrirPopup(await estadoManual.getValue(), agora))
  await sincronizarAlarmes(agora)
}

// ponytail: sem botão na tela desde 01/12 (o acompanhamento só dura 30 min); fica porque `habitualParadoAte` está no estado salvo. Tirar junto com uma migração do estado.
/** "parar": desliga até a próxima abertura do popup (ou a próxima janela habitual). */
export async function pararAcompanhamento(agora = Date.now()): Promise<void> {
  await estadoManual.setValue(aoParar(await acompanhamentoAtual(agora)))
  await sincronizarAlarmes(agora)
}

export async function acompanhamentoAtual(agora = Date.now()): Promise<Acompanhamento> {
  const [config, manual] = await Promise.all([configuracao.getValue(), estadoManual.getValue()])
  return config ? decidirAcompanhamento(config.horarioHabitual, manual, agora) : { ativo: false }
}

/** Consulta o feed, calcula e guarda a situação. Atualiza o ícone enquanto acompanha. */
export async function executarCiclo(agora = Date.now()): Promise<UltimaConsulta | null> {
  const config = await configuracao.getValue()
  if (!config) return null

  // Só o recorte da linha escolhida; o bh.json inteiro só é aberto se o recorte não servir
  // (ausente, dados de outra versão ou configuração trocada).
  const obtido = await garantirRecorte(await recorteItem.getValue(), config, VERSAO_DADOS, carregarDados)
  if (!obtido.ok) {
    const consulta: UltimaConsulta = {
      instante: agora,
      situacao: { tipo: 'fora-do-ar', detalhe: obtido.detalhe },
    }
    await ultimaConsulta.setValue(consulta)
    return consulta
  }
  if (obtido.remontado) await recorteItem.setValue(obtido.recorte)
  const alvos = alvosDoRecorte(obtido.recorte)
  const linha = alvos[0]?.padrao.linha
  if (linha === undefined) {
    const detalhe = 'O ponto ou a linha escolhidos não existem mais nos dados. Escolha de novo.'
    const consulta: UltimaConsulta = { instante: agora, situacao: { tipo: 'fora-do-ar', detalhe } }
    await ultimaConsulta.setValue(consulta)
    return consulta
  }

  // Lê os dois sentidos dos NL do grupo: a troca de SV sem zerar o DT (2.3) só aparece assim.
  const nl = [...new Set(alvos.flatMap((a) => a.filtro.nl))]
  const feed = await buscarFeed({ nl, sv: [1, 2] }, agora)
  const [memoria, totais, manual] = await Promise.all([
    memoriaEta.getValue(),
    totaisFeed.getValue(),
    estadoManual.getValue(),
  ])
  const passo = passoDoCiclo({ memoria, totais, manual }, alvos, feed, agora)
  // Resposta parcial: nada muda (nem badge, nem memória).
  if (passo.descartado || !passo.situacao) return ultimaConsulta.getValue()

  const alvo = passo.estado.manual.alvo
  const consulta: UltimaConsulta = {
    instante: agora,
    situacao: passo.situacao,
    ...(passo.alvoSemSinal && alvo ? { alvoSemSinal: { segundos: alvo.segundos } } : {}),
  }
  await Promise.all([
    memoriaEta.setValue(passo.estado.memoria),
    totaisFeed.setValue(passo.estado.totais),
    estadoManual.setValue(passo.estado.manual),
    ultimaConsulta.setValue(consulta),
  ])

  const acompanhamento = await sincronizarAlarmes(agora)
  if (!acompanhamento.ativo) return consulta

  const cores = coresDoBadge(consulta.situacao)
  await browser.action.setBadgeBackgroundColor({ color: cores.fundo })
  await browser.action.setBadgeTextColor?.({ color: cores.texto })
  await browser.action.setBadgeText({ text: textoBadge(consulta.situacao) })
  return consulta
}
