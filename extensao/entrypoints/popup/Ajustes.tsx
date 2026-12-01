import type { Configuracao } from '@/utils/armazenamento'
import { CamposPreferencias, Cartao, Pilula } from './componentes'

export function Ajustes({
  config,
  aoMudar,
  aoTrocarPonto,
  aoVoltar,
}: {
  config: Configuracao
  aoMudar: (config: Configuracao) => void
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
