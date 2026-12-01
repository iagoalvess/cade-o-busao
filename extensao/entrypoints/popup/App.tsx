import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  configuracao,
  estadoManual,
  ultimaConsulta,
  type Configuracao,
  type EstadoManual,
  type UltimaConsulta,
} from '@/utils/armazenamento'
import { definirAcompanharAgora, executarCiclo } from '@/utils/ciclo'
import { carregarDados, padroesPorId, type ResultadoDados } from '@/utils/dados'
import { NOME_DO_PRODUTO } from '@/utils/produto'
import { decidirAcompanhamento } from '@/utils/regras'
import { Ajustes } from './Ajustes'
import { Configurar } from './Configurar'
import { Mascote } from './componentes'
import { CabecalhoPrincipal, Principal } from './Principal'

type Tela = 'principal' | 'ajustes' | 'configurar'
const INTERVALO_MS = 30_000

export function App() {
  const [dados, setDados] = useState<ResultadoDados | null>(null)
  const [config, setConfig] = useState<Configuracao | null | undefined>(undefined)
  const [manual, setManual] = useState<EstadoManual>({ ate: null, alvo: null, habitualParadoAte: null })
  const [consulta, setConsulta] = useState<UltimaConsulta | null>(null)
  const [consultando, setConsultando] = useState(false)
  const [tela, setTela] = useState<Tela>('principal')
  const [agora, setAgora] = useState(() => Date.now())

  // Carrega o que está guardado e acompanha as mudanças (o service worker também escreve).
  useEffect(() => {
    void carregarDados().then(setDados)
    void configuracao.getValue().then(setConfig)
    void estadoManual.getValue().then(setManual)
    void ultimaConsulta.getValue().then(setConsulta)
    const desligar = [
      configuracao.watch(setConfig),
      estadoManual.watch(setManual),
      ultimaConsulta.watch(setConsulta),
    ]
    return () => desligar.forEach((f) => f())
  }, [])

  const consultar = useCallback(async () => {
    setConsultando(true)
    try {
      const nova = await executarCiclo()
      if (nova) setConsulta(nova)
    } finally {
      setAgora(Date.now())
      setConsultando(false)
    }
  }, [])

  // Com configuração, consulta o feed ao abrir e depois a cada 30 s enquanto o popup está aberto.
  const chaveConsulta = config ? `${config.padraoIds.join(',')}|${config.pontoId}` : null
  useEffect(() => {
    if (!chaveConsulta) return
    const primeira = setTimeout(() => void consultar(), 0)
    const id = setInterval(() => void consultar(), INTERVALO_MS)
    return () => {
      clearTimeout(primeira)
      clearInterval(id)
    }
  }, [chaveConsulta, consultar])

  const acompanhamento = useMemo(
    () =>
      config ? decidirAcompanhamento(config.horarioHabitual, manual, agora) : ({ ativo: false } as const),
    [config, manual, agora],
  )

  const alternarAcompanhar = async () => {
    const ligar = !acompanhamento.ativo
    await definirAcompanharAgora(ligar)
    setAgora(Date.now())
    if (ligar) void consultar()
  }

  const guardar = async (nova: Configuracao) => {
    await configuracao.setValue(nova)
    setConfig(nova)
  }

  const salvarEscolha = async (nova: Configuracao) => {
    if (nova.padraoIds.join() !== config?.padraoIds.join() || nova.pontoId !== config?.pontoId) {
      await ultimaConsulta.setValue(null)
      setConsulta(null)
    }
    await guardar(nova)
    setTela('principal')
  }

  // Chamada como função, não como componente, para não remontar as telas a cada atualização.
  const corpo = () => {
    if (dados === null || config === undefined) return <p className="text-suave text-sm">Carregando…</p>
    if (!dados.ok) {
      return (
        <div className="flex items-center gap-3">
          <Mascote pose="confuso" tamanho={56} />
          <p className="text-sm">
            Não deu para abrir os dados dos pontos e linhas.
            <small className="text-suave block">{dados.detalhe}</small>
          </p>
        </div>
      )
    }
    if (!config || tela === 'configurar') {
      return (
        <Configurar
          dados={dados.dados}
          atual={config}
          aoSalvar={(c) => void salvarEscolha(c)}
          aoCancelar={config ? () => setTela('principal') : undefined}
        />
      )
    }
    if (tela === 'ajustes') {
      return (
        <Ajustes
          config={config}
          acompanhamento={acompanhamento}
          aoMudar={(c) => void guardar(c)}
          aoAlternarAcompanhar={() => void alternarAcompanhar()}
          aoTrocarPonto={() => setTela('configurar')}
          aoVoltar={() => setTela('principal')}
        />
      )
    }
    return (
      <Principal
        config={config}
        ponto={dados.dados.pontos.find((p) => p.id === config.pontoId)}
        padrao={padroesPorId(dados.dados, config.padraoIds)[0]}
        consulta={consulta}
        consultando={consultando}
        acompanhamento={acompanhamento}
        agora={agora}
        aoAlternarAcompanhar={() => void alternarAcompanhar()}
      />
    )
  }

  return (
    <main className="bg-fundo text-texto w-[340px] p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-base font-extrabold tracking-tight">{NOME_DO_PRODUTO}</h1>
        {dados?.ok && config && tela === 'principal' && (
          <CabecalhoPrincipal
            consulta={consulta}
            consultando={consultando}
            aoAbrirAjustes={() => setTela('ajustes')}
          />
        )}
      </header>
      {corpo()}
    </main>
  )
}
