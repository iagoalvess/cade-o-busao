import { useMemo, useState } from 'react'
import { CAMINHADA_PADRAO_MIN, type Configuracao } from '@/utils/armazenamento'
import { buscarPontos, linhasDoPonto, type OpcaoDeLinha } from '@/utils/dados'
import type { DadosBH, Ponto } from '@/utils/tipos-dados'
import { CamposPreferencias, Cartao, Letreiro, Mascote, Pilula } from './componentes'

const BOTAO_LISTA = 'hover:bg-fundo w-full cursor-pointer rounded-lg px-2 py-1.5 text-left text-sm'

/** Primeira configuração (e "trocar ponto ou linha"): ponto → linha → caminhada. */
export function Configurar({
  dados,
  atual,
  aoSalvar,
  aoCancelar,
}: {
  dados: DadosBH
  atual: Configuracao | null
  aoSalvar: (config: Configuracao) => void
  aoCancelar?: () => void
}) {
  const [termo, setTermo] = useState('')
  const [ponto, setPonto] = useState<Ponto | null>(null)
  const [escolhida, setEscolhida] = useState<OpcaoDeLinha | null>(null)
  const [caminhadaMin, setCaminhadaMin] = useState(atual?.caminhadaMin ?? CAMINHADA_PADRAO_MIN)
  const [horarioHabitual, setHorarioHabitual] = useState(atual?.horarioHabitual ?? null)

  const resultados = useMemo(() => buscarPontos(dados.pontos, termo), [dados.pontos, termo])
  const opcoes = useMemo(() => (ponto ? linhasDoPonto(dados, ponto.id) : []), [dados, ponto])

  const titulo = !ponto ? 'Qual é o seu ponto?' : !escolhida ? 'E a sua linha?' : 'Quase lá'
  const subtitulo = !ponto
    ? 'Busque por um trecho do endereço.'
    : !escolhida
      ? ponto.nome
      : 'Quanto tempo você leva até o ponto?'

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Mascote pose="esperando" tamanho={56} />
        <div>
          <h2 className="text-lg leading-tight font-extrabold tracking-tight">{titulo}</h2>
          <small className="text-suave">{subtitulo}</small>
        </div>
      </div>

      {!ponto && (
        <Cartao>
          <input
            type="search"
            placeholder="Ex.: Afonso Pena 1500"
            aria-label="Buscar ponto"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            className="border-linha bg-fundo focus:border-acao w-full rounded-full border px-4 py-2 text-sm outline-none"
          />
          <ul className="mt-2 max-h-72 overflow-y-auto">
            {resultados.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setPonto(p)} className={BOTAO_LISTA}>
                  {p.nome}
                </button>
              </li>
            ))}
          </ul>
          {termo.trim().length >= 2 && resultados.length === 0 && (
            <small className="text-suave mt-2 block">Nenhum ponto com esse nome. Tente outro trecho.</small>
          )}
        </Cartao>
      )}

      {ponto && !escolhida && (
        <Cartao>
          {opcoes.length === 0 && (
            <small className="text-suave">Nenhuma linha municipal passa neste ponto.</small>
          )}
          <ul className="max-h-72 overflow-y-auto">
            {opcoes.map((opcao) => (
              <li key={opcao.chave}>
                <button type="button" onClick={() => setEscolhida(opcao)} className={BOTAO_LISTA}>
                  <Letreiro numero={opcao.numero} />
                  {opcao.nome}
                  <small className="text-suave block">sentido {opcao.destino}</small>
                </button>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {ponto && escolhida && (
        <Cartao>
          <CamposPreferencias
            caminhadaMin={caminhadaMin}
            horarioHabitual={horarioHabitual}
            aoMudar={(m) => {
              if (m.caminhadaMin !== undefined) setCaminhadaMin(m.caminhadaMin)
              if (m.horarioHabitual !== undefined) setHorarioHabitual(m.horarioHabitual)
            }}
          />
        </Cartao>
      )}

      <div className="flex justify-between gap-2">
        {ponto ? (
          <Pilula secundaria onClick={() => (escolhida ? setEscolhida(null) : setPonto(null))}>
            Voltar
          </Pilula>
        ) : aoCancelar ? (
          <Pilula secundaria onClick={aoCancelar}>
            Cancelar
          </Pilula>
        ) : (
          <span />
        )}
        {ponto && escolhida && (
          <Pilula
            onClick={() =>
              aoSalvar({
                pontoId: ponto.id,
                padraoIds: escolhida.padroes.map((p) => p.id),
                caminhadaMin,
                horarioHabitual,
              })
            }
          >
            Salvar
          </Pilula>
        )}
      </div>
    </div>
  )
}
