// Uma rodada de consulta: feed → tempo → ícone, aviso e alarme. Usada pelo service worker e pelo popup.
import { browser } from 'wxt/browser'
import {
  configuracao,
  estadoManual,
  historicoLeituras,
  notificados as notificadosItem,
  ultimaConsulta,
  type UltimaConsulta,
} from './armazenamento'
import { carregarDados, padroesPorId } from './dados'
import { atualizarHistorico, estimarChegadasDoGrupo } from './eta'
import { buscarFeed, filtroDoGrupo, filtroDoPadrao } from './feed'
import {
  atualizarAlvo,
  classificarSituacao,
  coresDoBadge,
  aoAbrirPopup,
  aoParar,
  decidirAcompanhamento,
  podarNotificados,
  proximoInicioHabitual,
  quemNotificar,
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
  const alvos = padroesPorId(dados, config.padraoIds)
    .map((padrao) => ({
      padrao,
      indicePonto: padrao.pontos.indexOf(config.pontoId),
      filtro: filtroDoPadrao(padrao, dados.padroes),
    }))
    .filter((a) => a.indicePonto >= 0)
  const linha = alvos[0]?.padrao.linha
  if (linha === undefined) {
    const detalhe = 'O ponto ou a linha escolhidos não existem mais nos dados. Escolha de novo.'
    const consulta: UltimaConsulta = { instante: agora, situacao: { tipo: 'fora-do-ar', detalhe } }
    await ultimaConsulta.setValue(consulta)
    return consulta
  }

  const feed = await buscarFeed(
    filtroDoGrupo(
      alvos.map((a) => a.padrao),
      dados.padroes,
    ),
    agora,
  )
  const historico = await historicoLeituras.getValue()
  const chegadas = feed.ok ? estimarChegadasDoGrupo(alvos, feed.leituras, historico, agora) : []
  if (feed.ok) await historicoLeituras.setValue(atualizarHistorico(historico, feed.leituras, agora))

  const consulta: UltimaConsulta = { instante: agora, situacao: classificarSituacao(feed, chegadas) }
  await ultimaConsulta.setValue(consulta)

  // "Acompanhar agora" para sozinho quando o ônibus passa.
  const manual = await estadoManual.getValue()
  if (manual.ate !== null && manual.ate > agora && feed.ok) {
    const { alvo, passou } = atualizarAlvo(manual.alvo, chegadas)
    await estadoManual.setValue({ ...manual, ate: passou ? null : manual.ate, alvo })
  }

  const acompanhamento = await sincronizarAlarmes(agora)
  if (!acompanhamento.ativo) return consulta

  const cores = coresDoBadge(consulta.situacao)
  await browser.action.setBadgeBackgroundColor({ color: cores.fundo })
  await browser.action.setBadgeTextColor?.({ color: cores.texto })
  await browser.action.setBadgeText({ text: textoBadge(consulta.situacao) })

  const jaAvisados = podarNotificados(await notificadosItem.getValue(), agora)
  for (const chegada of quemNotificar(chegadas, config.caminhadaMin, jaAvisados)) {
    jaAvisados[chegada.veiculo] = agora
    await browser.notifications.create(`chegada-${chegada.veiculo}-${agora}`, {
      type: 'basic',
      iconUrl: browser.runtime.getURL('/icon/128.png'),
      title: 'Uai, cadê o busão?',
      message: textoNotificacao(linha, chegada.segundos),
    })
  }
  await notificadosItem.setValue(jaAvisados)
  return consulta
}
