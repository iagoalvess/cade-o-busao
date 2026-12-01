import { LINKS, Pilula } from './base'

// Só linhas convencionais (azul), conferidas no GTFS: o número precisa combinar com a pintura (marca/GOSTO.md).
const LETREIRO = ['9202', '4103', '9105', '9202', 'AGORA', '9202']

const PONTOS = [
  { linha: '9202', lugar: 'Av. Amazonas', minutos: ['4 min', '3 min', '2 min', 'agora'], classe: 'ponto-1' },
  {
    linha: '4103',
    lugar: 'Av. Afonso Pena',
    minutos: ['12 min', '11 min', '10 min', '9 min'],
    classe: 'ponto-2',
  },
  { linha: '9105', lugar: 'Rua da Bahia', minutos: ['2 min', '1 min', 'agora', '15 min'], classe: 'ponto-3' },
]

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
            Uai, cadê o <span className="sublinhado">busão</span>?
          </h1>
          <p className="text-suave mt-7 max-w-xl text-lg leading-relaxed sm:text-xl">
            Escolha o seu ponto e a sua linha. O ícone do Chrome conta os minutos até o ônibus chegar e mostra
            a hora de sair. Sem abrir o celular, sem abrir aba nenhuma.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Pilula href={LINKS.chromeWebStore} externo grande>
              Instalar no Chrome
            </Pilula>
            <Pilula href={LINKS.github} variante="contorno" externo grande>
              Ver no GitHub
            </Pilula>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[300px] sm:max-w-[400px]">
          <div className="bg-acao relative aspect-square rotate-[4deg] rounded-[3rem]">
            <div className="mascote-hero absolute -top-[12%] left-1/2 aspect-square w-[96%] -translate-x-1/2">
              <img
                src="/mascote/chegando.webp"
                alt="O Busão, mascote da extensão: a frente de um ônibus azul-escuro de BH, com faróis no lugar dos olhos e o letreiro de LED mostrando a linha, chegando animado."
                width={640}
                height={640}
                className="w-full"
              />
              {/* Letreiro de LED por cima do desenhado na pose "chegando": roda linhas convencionais reais. */}
              <span aria-hidden="true" className="letreiro-led">
                <span className="letreiro-faixa">
                  {LETREIRO.map((v, i) => (
                    <span key={i} className={v === 'AGORA' ? 'letreiro-msg' : undefined}>
                      {v}
                    </span>
                  ))}
                </span>
              </span>
            </div>
          </div>

          {/* Pontos de BH flutuando em volta, cada um contando até "agora". */}
          {PONTOS.map((p) => (
            <div key={p.linha} aria-hidden="true" className={`ponto-flutuante ${p.classe}`}>
              <span className="bg-texto text-acao rounded-lg px-2 py-0.5 text-sm font-extrabold">
                {p.linha}
              </span>
              <span>
                <b className="block text-sm font-bold">{p.lugar}</b>
                <span className="ponto-min">
                  <span>
                    {p.minutos.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </span>
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
