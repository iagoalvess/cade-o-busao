import type { ReactNode } from 'react'
import type { Pose } from '@/utils/regras'

/** Imagem do mascote. Se o arquivo da pose ainda não existir, some sem quebrar o layout. */
export function Mascote({ pose, tamanho = 72 }: { pose: Pose; tamanho?: number }) {
  return (
    <img
      key={pose}
      src={`/mascote/${pose}.png`}
      alt=""
      width={tamanho}
      height={tamanho}
      className="shrink-0 -rotate-3 rounded-2xl"
      onError={(e) => {
        e.currentTarget.hidden = true
      }}
    />
  )
}

/** Número da linha no estilo do letreiro: azul-escuro com âmbar. */
export function Letreiro({ numero }: { numero: string }) {
  return (
    <span className="bg-marca text-acao mr-1.5 inline-block rounded-lg px-2 py-0.5 text-[13px] font-extrabold">
      {numero}
    </span>
  )
}

export function Cartao({ children }: { children: ReactNode }) {
  return (
    <section className="bg-cartao rounded-2xl p-4 shadow-[0_1px_0_var(--color-linha),0_12px_30px_-18px_rgb(0_0_0/0.4)]">
      {children}
    </section>
  )
}

export function Pilula({
  children,
  onClick,
  secundaria = false,
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  secundaria?: boolean
  disabled?: boolean
}) {
  const estilo = secundaria
    ? 'text-texto shadow-[inset_0_0_0_2px_var(--color-linha)] hover:bg-cartao'
    : 'bg-acao text-marca hover:brightness-105 active:translate-y-px'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${estilo} cursor-pointer rounded-full px-4 py-2.5 text-sm font-bold whitespace-nowrap transition disabled:cursor-default disabled:opacity-50`}
    >
      {children}
    </button>
  )
}

export function Aviso({ children }: { children: ReactNode }) {
  return <div className="bg-marca rounded-xl px-3 py-2 text-xs text-[#FFE3A3]">{children}</div>
}

/** Campos de caminhada e horário habitual, usados na primeira configuração e nas configurações. */
export function CamposPreferencias({
  caminhadaMin,
  horarioHabitual,
  aoMudar,
}: {
  caminhadaMin: number
  horarioHabitual: string | null
  aoMudar: (mudanca: { caminhadaMin?: number; horarioHabitual?: string | null }) => void
}) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <label className="flex items-center justify-between gap-2">
        <span>Minutos a pé até o ponto</span>
        <input
          type="number"
          min={0}
          max={60}
          value={caminhadaMin}
          onChange={(e) => aoMudar({ caminhadaMin: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })}
          className="border-linha bg-fundo w-16 rounded-lg border px-2 py-1 text-right"
        />
      </label>
      <label className="flex items-center justify-between gap-2">
        <span>
          Horário em que costuma sair <small className="text-suave">(opcional)</small>
        </span>
        <input
          type="time"
          value={horarioHabitual ?? ''}
          onChange={(e) => aoMudar({ horarioHabitual: e.target.value || null })}
          className="border-linha bg-fundo rounded-lg border px-2 py-1"
        />
      </label>
      {horarioHabitual && (
        <small className="text-suave">
          Acompanha sozinho de 30 min antes até 1 h depois das {horarioHabitual}.
        </small>
      )}
    </div>
  )
}
