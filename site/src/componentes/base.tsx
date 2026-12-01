import type { ReactNode } from 'react'

export const LINKS = {
  github: 'https://github.com/iagoalvess/cade-o-busao',
  release: 'https://github.com/iagoalvess/cade-o-busao/releases/latest',
  dadosPbh: 'https://dados.pbh.gov.br/',
  autor: 'https://www.linkedin.com/in/iago-alvess',
  // TODO: trocar pelo link do item quando a loja gerar o ID
  chromeWebStore: 'https://chromewebstore.google.com/',
} as const

type PilulaProps = {
  href: string
  children: ReactNode
  /** `claro` é o contorno para fundo azul-escuro. */
  variante?: 'acao' | 'contorno' | 'claro'
  externo?: boolean
  grande?: boolean
  className?: string
}

/** Botão em pílula: âmbar com texto azul-escuro (ação) ou só contorno (secundário). */
export function Pilula({
  href,
  children,
  variante = 'acao',
  externo = false,
  grande = false,
  className = '',
}: PilulaProps) {
  const tamanho = grande ? 'px-6 py-3.5 text-base' : 'px-4 py-2.5 text-sm'
  const estilo = {
    acao: 'bg-acao text-texto hover:brightness-105 active:translate-y-px',
    contorno: 'text-texto ring-2 ring-linha ring-inset hover:bg-cartao',
    claro: 'text-fundo ring-2 ring-fundo/40 ring-inset hover:bg-fundo/10',
  }[variante]
  return (
    <a
      href={href}
      {...(externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition ${tamanho} ${estilo} ${className}`}
    >
      {children}
    </a>
  )
}

type CabecaSecaoProps = {
  id: string
  sobretitulo: string
  titulo: ReactNode
  children: ReactNode
}

/** Cabeçalho de seção: título grande à esquerda e o texto de apoio ao lado. */
export function CabecaSecao({ id, sobretitulo, titulo, children }: CabecaSecaoProps) {
  return (
    <div className="grid items-end gap-6 md:grid-cols-[1.3fr_1fr] md:gap-12">
      <div>
        <p className="text-suave mb-3 text-sm font-bold tracking-wide uppercase">{sobretitulo}</p>
        <h2 id={id} className="text-4xl leading-[1.05] sm:text-5xl">
          {titulo}
        </h2>
      </div>
      <div className="text-suave text-lg leading-relaxed">{children}</div>
    </div>
  )
}

/** Número redondo dos passos. */
export function Numero({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="bg-texto text-fundo grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold"
    >
      {n}
    </span>
  )
}
