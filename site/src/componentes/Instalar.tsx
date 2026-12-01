import type { ReactNode } from 'react'
import { CabecaSecao, LINKS, Numero, Pilula } from './base'

const PASSOS: { titulo: string; texto: ReactNode }[] = [
  {
    titulo: 'Abra a página na Chrome Web Store',
    texto: (
      <>
        Pelo botão{' '}
        <a
          href={LINKS.chromeWebStore}
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold underline"
        >
          Abrir na Chrome Web Store
        </a>
        , aqui do lado.
      </>
    ),
  },
  {
    titulo: 'Clique em "Usar no Chrome"',
    texto: 'É o botão azul no canto direito da página da extensão.',
  },
  {
    titulo: 'Confirme em "Adicionar extensão"',
    texto:
      'O Chrome mostra o que a extensão pode fazer: guardar suas preferências e ler a posição dos ônibus da PBH.',
  },
  {
    titulo: 'Fixe o ícone na barra',
    texto: 'Clique na peça de quebra-cabeça, ao lado da barra de endereço, e no alfinete do Cadê o Busão.',
  },
  {
    titulo: 'Escolha o seu ponto e a sua linha',
    texto:
      'Clique no ícone, busque o ponto pelo endereço e marque a linha. Pronto: o número começa a contar.',
  },
]

export function Instalar() {
  return (
    <section aria-labelledby="instalar" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
      <CabecaSecao
        id="instalar"
        sobretitulo="Instalar"
        titulo={
          <>
            Cinco passos e <span className="sublinhado">pronto</span>.
          </>
        }
      >
        <p>
          Está na Chrome Web Store: instala em poucos cliques, sem cadastro e de graça. Funciona também no
          Edge.
        </p>
      </CabecaSecao>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <ol className="bg-cartao border-linha divide-linha divide-y rounded-3xl border">
          {PASSOS.map((passo, i) => (
            <li key={passo.titulo} className="flex gap-4 p-5 sm:p-6">
              <Numero n={i + 1} />
              <div>
                <h3 className="text-lg">{passo.titulo}</h3>
                <div className="text-suave mt-1 leading-relaxed">{passo.texto}</div>
              </div>
            </li>
          ))}
        </ol>

        <aside className="space-y-6">
          <img
            src="/mascote/esperando.webp"
            alt="O Busão esperando, com o olhar de lado, como quem aguarda no ponto."
            width={640}
            height={640}
            loading="lazy"
            className="mx-auto w-48 lg:w-64"
          />
          <Pilula href={LINKS.chromeWebStore} externo grande className="w-full">
            Abrir na Chrome Web Store
          </Pilula>
          <div className="border-acao bg-cartao rounded-2xl border-2 p-5 text-sm leading-relaxed">
            <p className="font-bold">Usa o Edge?</p>
            <p className="text-suave mt-1">
              O Edge instala direto da Chrome Web Store. Na primeira vez, ele pergunta se pode: clique em
              "Permitir extensões de outras lojas" e depois no botão de instalar.
            </p>
          </div>
        </aside>
      </div>
    </section>
  )
}
