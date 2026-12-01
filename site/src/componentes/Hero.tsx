import { LINKS, Pilula } from './base'

export function Hero() {
  return (
    <section
      id="topo"
      aria-labelledby="titulo-hero"
      className="mx-auto max-w-[1200px] px-4 pt-12 pb-20 sm:px-6 md:pt-20"
    >
      <div className="grid items-center gap-14 md:grid-cols-[1.25fr_1fr] md:gap-10">
        <div>
          <p className="border-linha bg-cartao text-suave mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold">
            <span aria-hidden="true" className="bg-acao h-2.5 w-4 rounded-full" />
            Grátis · sem cadastro · só para BH
          </p>
          <h1 id="titulo-hero" className="text-[3.25rem] leading-[0.95] sm:text-7xl lg:text-[5.5rem]">
            Uai, cadê o busão? <span className="sublinhado">Já vem.</span>
          </h1>
          <p className="text-suave mt-7 max-w-xl text-lg leading-relaxed sm:text-xl">
            Escolha o seu ponto e a sua linha. O ícone do Chrome conta os minutos até o ônibus chegar e avisa
            a hora de sair. Sem abrir o celular, sem abrir aba nenhuma.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Pilula href="#instalar" grande>
              Instalar no Chrome
            </Pilula>
            <Pilula href={LINKS.github} variante="contorno" externo grande>
              Ver no GitHub
            </Pilula>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[300px] sm:max-w-[400px]">
          <div className="bg-acao relative aspect-square rotate-[4deg] rounded-[3rem]">
            <img
              src="/mascote/chegando.webp"
              alt="O Busão, mascote da extensão: a frente de um ônibus azul-escuro de BH, com faróis no lugar dos olhos e o letreiro 9202, chegando animado."
              width={640}
              height={640}
              className="absolute -top-[12%] left-1/2 w-[96%] -translate-x-1/2"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
