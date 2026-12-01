// Uma rodada de consulta: feed → tempo → ícone, aviso e alarme. Usada pelo service worker e pelo popup.
import { browser } from 'wxt/browser'
import {
  configuracao,
  estadoManual,
  memoriaEta,
  notificados as notificadosItem,
  totaisFeed,
  ultimaConsulta,
  type UltimaConsulta,
} from './armazenamento'
import { carregarDados, montarAlvos } from './dados'
import { buscarFeed, filtroDoGrupo } from './feed'
import { passoDoCiclo } from './passo'
import {
  coresDoBadge,
  aoAbrirPopup,
  aoParar,
  decidirAcompanhamento,
  proximoInicioHabitual,
  textoBadge,
  textoNotificacao,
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
  await notificadosItem.setValue({})
  await sincronizarAlarmes(agora)
}

export async function acompanhamentoAtual(agora = Date.now()): Promise<Acompanhamento> {
  const [config, manual] = await Promise.all([configuracao.getValue(), estadoManual.getValue()])
  return config ? decidirAcompanhamento(config.horarioHabitual, manual, agora) : { ativo: false }
}

/** Consulta o feed, calcula e guarda a situação. Atualiza ícone e avisos enquanto acompanha. */
export async function executarCiclo(agora = Date.now()): Promise<UltimaConsulta | null> {
  const config = await configuracao.getValue()
  if (!config) return null

  const carregados = await carregarDados()
  if (!carregados.ok) {
    const consulta: UltimaConsulta = {
      instante: agora,
      situacao: { tipo: 'fora-do-ar', detalhe: carregados.detalhe },
    }
    await ultimaConsulta.setValue(consulta)
    return consulta
  }
  const { dados } = carregados
  const alvos = montarAlvos(dados, config.pontoId, config.padraoIds)
  const linha = alvos[0]?.padrao.linha
  if (linha === undefined) {
    const detalhe = 'O ponto ou a linha escolhidos não existem mais nos dados. Escolha de novo.'
    const consulta: UltimaConsulta = { instante: agora, situacao: { tipo: 'fora-do-ar', detalhe } }
    await ultimaConsulta.setValue(consulta)
    return consulta
  }

  // Lê os dois sentidos dos NL do grupo: a troca de SV sem zerar o DT (2.3) só aparece assim.
  const filtro = filtroDoGrupo(
    alvos.map((a) => a.padrao),
    dados.padroes,
  )
  const feed = await buscarFeed({ nl: filtro.nl, sv: [1, 2] }, agora)
  const [memoria, totais, manual, notificados] = await Promise.all([
    memoriaEta.getValue(),
    totaisFeed.getValue(),
    estadoManual.getValue(),
    notificadosItem.getValue(),
  ])
  const acompanhando = decidirAcompanhamento(config.horarioHabitual, manual, agora).ativo
  const passo = passoDoCiclo({ memoria, totais, manual, notificados }, alvos, feed, agora, {
    caminhadaMin: config.caminhadaMin,
    acompanhando,
  })
  // Resposta parcial: nada muda (nem badge, nem aviso, nem memória).
  if (passo.descartado || !passo.situacao) return ultimaConsulta.getValue()

  const consulta: UltimaConsulta = { instante: agora, situacao: passo.situacao }
  await Promise.all([
    memoriaEta.setValue(passo.estado.memoria),
    totaisFeed.setValue(passo.estado.totais),
    estadoManual.setValue(passo.estado.manual),
    notificadosItem.setValue(passo.estado.notificados),
    ultimaConsulta.setValue(consulta),
  ])

  const acompanhamento = await sincronizarAlarmes(agora)
  if (!acompanhamento.ativo) return consulta

  const cores = coresDoBadge(consulta.situacao)
  await browser.action.setBadgeBackgroundColor({ color: cores.fundo })
  await browser.action.setBadgeTextColor?.({ color: cores.texto })
  await browser.action.setBadgeText({ text: textoBadge(consulta.situacao) })

  for (const chegada of passo.avisar) {
    await browser.notifications.create(`chegada-${chegada.veiculo}-${agora}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: 'Uai, cadê o busão?',
      message: textoNotificacao(linha, chegada.segundos),
    })
  }
  return consulta
}
