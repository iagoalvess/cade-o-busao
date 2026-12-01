/**
 * Demonstração em HTML/CSS: a barra do Chrome com o ícone e o badge contando, o popup e a hora de sair.
 * A contagem é só CSS (estilo.css, .contador-faixa) e para com prefers-reduced-motion.
 */

const MINUTOS = ['4', '3', '2', '1', 'já']

function Contador({ valores, className = '' }: { valores: string[]; className?: string }) {
  return (
    <span aria-hidden="true" className={`contador ${className}`}>
      <span className="contador-faixa">
        {valores.map((v) => (
          <span key={v}>{v}</span>
        ))}
      </span>
    </span>
  )
}

function BarraChrome() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dadce0] bg-white shadow-[0_24px_48px_-32px_rgb(18_38_63/0.5)]">
      {/* Abas */}
      <div className="flex items-end gap-2 bg-[#dee1e6] px-3 pt-2">
        <span aria-hidden="true" className="mr-1 mb-2.5 flex gap-1.5">
          <i className="size-2.5 rounded-full bg-[#ff5f57]" />
          <i className="size-2.5 rounded-full bg-[#febc2e]" />
          <i className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="truncate rounded-t-lg bg-white px-4 py-2 text-xs font-semibold text-[#3c4043]">
          Planilha do trabalho
        </span>
      </div>
      {/* Barra de endereço e ícones de extensão */}
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span className="min-w-0 flex-1 truncate rounded-full bg-[#f1f3f4] px-4 py-1.5 text-xs text-[#5f6368]">
          docs.exemplo.com/planilha
        </span>
        <span aria-hidden="true" className="size-4 rounded-full bg-[#dadce0]" />
        <span className="relative grid size-8 place-items-center rounded-full bg-[#e8eaed] ring-2 ring-[#1a73e8]/40">
          <img src="/icones/icone-32.png" alt="" width={20} height={20} className="size-5" />
          <span className="bg-acao text-texto absolute -right-1.5 -bottom-1 rounded px-1 py-0.5 text-[10px] font-extrabold">
            <Contador valores={MINUTOS} />
          </span>
        </span>
        <span aria-hidden="true" className="size-6 rounded-full bg-[#c58af9]/50" />
      </div>
    </div>
  )
}

function Popup() {
  return (
    <div className="bg-cartao border-linha w-full rounded-2xl border p-5 shadow-[0_24px_48px_-32px_rgb(18_38_63/0.5)]">
      <p className="text-suave flex items-center gap-2 text-sm">
        <span className="bg-texto text-acao rounded-lg px-2 py-0.5 font-extrabold">9202</span>
        Av. Amazonas, 1500
      </p>
      <p className="mt-3 text-6xl font-extrabold tracking-tighter">
        <Contador valores={MINUTOS.map((m) => (m === 'já' ? 'agora' : `${m} min`))} />
      </p>
      <p className="mt-3 flex flex-wrap gap-1.5 text-sm">
        <span className="bg-fundo rounded-full px-3 py-1">depois 12 min</span>
        <span className="bg-fundo rounded-full px-3 py-1">25 min</span>
      </p>
      {/* Igual ao card da extensão: o balão acende (creme → azul-escuro) quando faltam 2 min. */}
      <p className="aviso-sair mt-4 rounded-2xl rounded-bl-sm px-3.5 py-2 text-[15px] font-extrabold tracking-tight">
        Corre que o trem já vem!
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="bg-acao rounded-xl px-3 py-1.5">
          <small className="block text-[10px] font-bold tracking-wider uppercase opacity-70">
            Saia a pé às
          </small>
          <b className="text-xl font-extrabold tracking-tight">15:48</b>
        </div>
        <div className="bg-fundo rounded-xl px-3 py-1.5">
          <small className="block text-[10px] font-bold tracking-wider uppercase opacity-70">
            Ônibus chega
          </small>
          <b className="text-xl font-extrabold tracking-tight">15:50</b>
        </div>
      </div>
    </div>
  )
}

export function Demonstracao() {
  return (
    <figure className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <BarraChrome />
        <div className="bg-cartao border-linha flex items-start gap-3 rounded-2xl border p-4 shadow-[0_24px_48px_-32px_rgb(18_38_63/0.5)] sm:max-w-sm">
          <img src="/icones/icone-48.png" alt="" width={40} height={40} className="size-10" />
          <div className="text-sm">
            <p className="font-bold">Linha 9202 chega em 4 min</p>
            <p className="text-suave">Saia a pé às 15:48</p>
          </div>
        </div>
      </div>
      <Popup />
      <figcaption className="sr-only">
        Exemplo: o ícone da extensão na barra do Chrome mostra 4, os minutos até o próximo ônibus da linha
        9202 chegar ao ponto da Av. Amazonas, 1500. O popup mostra os próximos ônibus, em 12 e 25 minutos, e a
        hora de sair.
      </figcaption>
    </figure>
  )
}
