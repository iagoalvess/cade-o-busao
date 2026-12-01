import type { Configuracao } from '@/utils/armazenamento'
import type { Acompanhamento } from '@/utils/regras'
import { CamposPreferencias, Cartao, Pilula } from './componentes'

export function Ajustes({
  config,
  acompanhamento,
  aoMudar,
  aoAlternarAcompanhar,
  aoTrocarPonto,
  aoVoltar,
}: {
  config: Configuracao
  acompanhamento: Acompanhamento
  aoMudar: (config: Configuracao) => void
  aoAlternarAcompanhar: () => void
  aoTrocarPonto: () => void
  aoVoltar: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold tracking-tight">Configurações</h2>
      <Cartao>
        <CamposPreferencias
          caminhadaMin={config.caminhadaMin}
          horarioHabitual={config.horarioHabitual}
          aoMudar={(m) => aoMudar({ ...config, ...m })}
        />
      </Cartao>
      <Cartao>
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>{acompanhamento.ativo ? 'Acompanhando agora' : 'Parado'}</span>
          <Pilula onClick={aoAlternarAcompanhar} secundaria={acompanhamento.ativo}>
            {acompanhamento.ativo ? 'Parar' : 'Acompanhar agora'}
          </Pilula>
        </div>
        <small className="text-suave mt-2 block text-xs">
          &quot;Acompanhar agora&quot; para sozinho quando o ônibus passa ou depois de 1 h.
        </small>
      </Cartao>
      <div className="flex justify-between gap-2">
        <Pilula secundaria onClick={aoVoltar}>
          Voltar
        </Pilula>
        <Pilula secundaria onClick={aoTrocarPonto}>
          Trocar ponto ou linha
        </Pilula>
      </div>
    </div>
  )
}
