import { useState } from 'react'
import type { ReactNode } from 'react'
import { CabecaSecao, LINKS, Numero, Pilula } from './base'

/** chrome://extensions não abre a partir de um link: o botão copia o endereço. */
function EnderecoCopiavel({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <span className="mt-2 inline-flex flex-wrap items-center gap-2">
      <code className="bg-fundo border-linha rounded-lg border px-2.5 py-1 text-sm font-bold">{texto}</code>
      <button
        type="button"
        onClick={copiar}
        className="text-texto ring-linha hover:bg-fundo rounded-full px-3 py-1 text-xs font-bold ring-2 transition ring-inset"
      >
        {copiado ? 'Copiado!' : 'Copiar'}
      </button>
      <output className="sr-only">{copiado ? 'Endereço copiado' : ''}</output>
    </span>
  )
}

const PASSOS: { titulo: string; texto: ReactNode }[] = [
  {
    titulo: 'Baixe o .zip da última versão',
    texto: (
      <>
        No{' '}
        <a href={LINKS.release} target="_blank" rel="noopener noreferrer" className="font-bold underline">
          GitHub Releases
        </a>
        , baixe o arquivo <code className="font-bold">.zip</code> e descompacte numa pasta que você não vai
        apagar.
      </>
    ),
  },
  {
    titulo: 'Abra as extensões do Chrome',
    texto: (
      <>
        Cole na barra de endereço:
        <br />
        <EnderecoCopiavel texto="chrome://extensions" />
      </>
    ),
  },
  {
    titulo: 'Ative o "Modo do desenvolvedor"',
    texto: 'É a chave no canto superior direito da página de extensões.',
  },
  {
    titulo: 'Clique em "Carregar sem compactação"',
    texto: 'Escolha a pasta que você descompactou. O Busão aparece na lista.',
  },
  {
    titulo: 'Fixe o ícone na barra',
    texto: 'Clique na peça de quebra-cabeça, ao lado da barra de endereço, e no alfinete do Cadê o Busão.',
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
          A extensão ainda não está na Chrome Web Store. Enquanto isso, instala pelo arquivo do GitHub, em uns
          2 minutos. Funciona também no Edge.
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
          <Pilula href={LINKS.release} externo grande className="w-full">
            Baixar o .zip no GitHub
          </Pilula>
          <div className="border-acao bg-cartao rounded-2xl border-2 p-5 text-sm leading-relaxed">
            <p className="font-bold">Computador da empresa?</p>
            <p className="text-suave mt-1">
              Alguns computadores de trabalho bloqueiam o modo do desenvolvedor. Se a chave estiver travada, a
              instalação por arquivo não vai funcionar aí: fale com o pessoal de TI ou use em casa.
            </p>
          </div>
        </aside>
      </div>
    </section>
  )
}
