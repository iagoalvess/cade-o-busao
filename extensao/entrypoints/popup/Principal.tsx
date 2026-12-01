import type { Configuracao, UltimaConsulta } from '@/utils/armazenamento'
import { formatarHora } from '@/utils/horario'
import {
  chegadaDoBadge,
  horaDeSair,
  minutosAte,
  onibusParaSair,
  poseDoMascote,
  textoAlvoSemSinal,
  type Situacao,
} from '@/utils/regras'
import type { Padrao, Ponto } from '@/utils/tipos-dados'
import { Aviso, Cartao, Letreiro, Mascote } from './componentes'

const MENSAGENS: Record<Exclude<Situacao['tipo'], 'chegadas'>, { titulo: string; texto: string }> = {
  'nenhum-a-caminho': {
    titulo: 'Nenhum a caminho',
    texto: 'Os ônibus da linha já passaram pelo seu ponto ou ainda não saíram.',
  },
  'sem-sinal': {
    titulo: 'Sem sinal',
    texto: 'Os ônibus da linha não mandam a posição há mais de 3 minutos.',
  },
  'fora-do-ar': {
    titulo: 'Feed fora do ar',
    texto: 'A PBH não respondeu. Tentamos de novo em 30 segundos.',
  },
  'fora-de-operacao': {
    titulo: 'Fora de operação',
    texto: 'Nenhum ônibus desta linha está rodando agora.',
  },
}

export function Principal({
  config,
  ponto,
  padrao,
  consulta,
  consultando,
  agora,
}: {
  config: Configuracao
  ponto: Ponto | undefined
  padrao: Padrao | undefined
  consulta: UltimaConsulta | null
  consultando: boolean
  agora: number
}) {
  const situacao = consulta?.situacao ?? null

  return (
    <div className="flex flex-col gap-3">
      <Cartao>
        <div className="flex items-start justify-between gap-2">
          <small className="text-suave text-xs">
            <Letreiro numero={padrao?.linha ?? '?'} />
            {ponto?.nome ?? 'Ponto não encontrado'}
            {padrao && <span className="block pt-1">sentido {padrao.destino}</span>}
          </small>
          <Mascote pose={poseDoMascote(situacao, config.caminhadaMin)} tamanho={56} />
        </div>
        <Conteudo
          situacao={situacao}
          consultando={consultando}
          caminhadaMin={config.caminhadaMin}
          agora={agora}
        />
        {consulta?.alvoSemSinal && <SemSinal segundos={consulta.alvoSemSinal.segundos} />}
      </Cartao>
    </div>
  )
}

/** Canto superior direito da tela principal: hora da última consulta e a engrenagem das configurações. */
export function CabecalhoPrincipal({
  consulta,
  consultando,
  aoAbrirAjustes,
}: {
  consulta: UltimaConsulta | null
  consultando: boolean
  aoAbrirAjustes: () => void
}) {
  return (
    <div className="text-suave flex items-center gap-2 text-xs">
      <span>
        {consultando ? 'Consultando…' : consulta ? `Atualizado às ${formatarHora(consulta.instante)}` : ''}
      </span>
      <button
        type="button"
        onClick={aoAbrirAjustes}
        aria-label="Configurações"
        title="Configurações"
        className="hover:bg-cartao hover:text-texto -m-1 cursor-pointer rounded-full p-1.5 transition-colors"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
    </div>
  )
}

function Conteudo({
  situacao,
  consultando,
  caminhadaMin,
  agora,
}: {
  situacao: Situacao | null
  consultando: boolean
  caminhadaMin: number
  agora: number
}) {
  if (!situacao) {
    return (
      <p className="mt-3 text-2xl font-extrabold tracking-tight">
        {consultando ? 'Procurando o busão…' : '—'}
      </p>
    )
  }

  if (situacao.tipo !== 'chegadas') {
    const { titulo, texto } = MENSAGENS[situacao.tipo]
    return (
      <div className="mt-2">
        <p className="text-2xl font-extrabold tracking-tight">{titulo}</p>
        <p className="text-suave mt-1 text-xs">{texto}</p>
        {situacao.tipo === 'fora-do-ar' && <p className="text-cinza mt-1 text-[11px]">{situacao.detalhe}</p>}
      </div>
    )
  }

  // O ônibus parado no terminal só fica em destaque se for o único (caso 2.1).
  const proximo = chegadaDoBadge(situacao.chegadas)
  const seguintes = situacao.chegadas.filter((c) => c !== proximo)
  const paraSair = onibusParaSair(situacao.chegadas, caminhadaMin)
  const saida = paraSair ? horaDeSair(paraSair.segundos, caminhadaMin, agora) : null
  const agoraNoPonto = proximo !== undefined && (proximo.segundos < 60 || proximo.situacao === 'no-ponto')
  const noTerminal = proximo?.situacao === 'no-terminal'

  return (
    <>
      <p className="mt-2 text-5xl leading-none font-extrabold tracking-tight">
        {agoraNoPonto ? 'Agora' : `${noTerminal ? '≥ ' : ''}${minutosAte(proximo?.segundos ?? 0)} min`}
      </p>
      {noTerminal && <p className="text-suave mt-1 text-xs">ainda parado, sai do terminal</p>}
      {proximo?.situacao === 'no-ponto' && <p className="text-suave mt-1 text-xs">no ponto</p>}
      <div className="my-3 flex flex-wrap gap-1.5">
        {seguintes.map((c, i) => (
          <span key={c.veiculo} className="bg-fundo rounded-full px-3 py-1 text-sm">
            {c.situacao === 'no-terminal'
              ? `sai do terminal, ≥ ${minutosAte(c.segundos)} min`
              : `${i === 0 ? 'depois ' : ''}${minutosAte(c.segundos)} min`}
          </span>
        ))}
      </div>
      {saida === null || !paraSair ? (
        <Aviso>{`Com ${caminhadaMin} min a pé, não dá tempo de pegar nenhum destes.`}</Aviso>
      ) : (
        <HoraDeSair saida={saida} chegada={agora + paraSair.segundos * 1000} agora={agora} />
      )}
    </>
  )
}

/** O ônibus seguido sumiu sem passar (caso 2.4): pode estar chegando sem mandar a posição. */
function SemSinal({ segundos }: { segundos: number }) {
  return (
    <output className="bg-fundo mt-2 block rounded-xl px-3 py-2 text-xs">
      {textoAlvoSemSinal(segundos)}
    </output>
  )
}

/** Opção 8 do rascunho: balão escuro com a frase em âmbar (como o letreiro) e as duas horas lado a lado. */
function HoraDeSair({ saida, chegada, agora }: { saida: number; chegada: number; agora: number }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="bg-marca text-acao rounded-2xl rounded-bl-sm px-3 py-2 text-[15px] font-extrabold tracking-tight">
        Corre que o trem já vem!
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-acao text-marca rounded-xl px-3 py-1.5">
          <small className="block text-[10px] font-bold tracking-wider uppercase opacity-70">
            Saia a pé às
          </small>
          <b className="text-xl font-extrabold tracking-tight">
            {saida - agora < 60_000 ? 'Agora' : formatarHora(saida)}
          </b>
        </div>
        <div className="bg-fundo rounded-xl px-3 py-1.5">
          <small className="block text-[10px] font-bold tracking-wider uppercase opacity-70">
            Ônibus chega
          </small>
          <b className="text-xl font-extrabold tracking-tight">{formatarHora(chegada)}</b>
        </div>
      </div>
    </div>
  )
}
