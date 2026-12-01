import type { ReactNode } from 'react'
import { CabecaSecao, LINKS } from './base'

const PERGUNTAS: { pergunta: string; resposta: ReactNode }[] = [
  {
    pergunta: 'É de graça?',
    resposta: 'É. Sem plano pago, sem anúncio e sem cadastro. O código é aberto, no GitHub.',
  },
  {
    pergunta: 'Funciona fora de BH?',
    resposta:
      'Não. Só as linhas municipais de Belo Horizonte, que são as que estão no feed da Prefeitura. As linhas metropolitanas não estão nesse feed, então ficam de fora.',
  },
  {
    pergunta: 'De onde vêm os dados?',
    resposta: (
      <>
        Do{' '}
        <a
          href={LINKS.dadosPbh}
          target="_blank"
          rel="noopener noreferrer"
          className="text-texto font-bold underline"
        >
          portal de dados abertos da PBH
        </a>
        , com licença CC-BY: a posição dos ônibus e a tabela de pontos e linhas. O tempo que aparece no ícone
        é uma estimativa feita com a distância até o ponto e a velocidade do ônibus. Trânsito e semáforo podem
        mudar a conta.
      </>
    ),
  },
  {
    pergunta: 'Coleta meus dados?',
    resposta:
      'Não. Não existe servidor nosso no meio: a extensão consulta a PBH direto e guarda seu ponto, sua linha e seus horários só no seu navegador.',
  },
  {
    pergunta: 'Dá para instalar sem a loja?',
    resposta:
      'Dá. O .zip de cada versão fica no GitHub Releases: é só descompactar e carregar em chrome://extensions, com o modo do desenvolvedor ligado.',
  },
]

export function Perguntas() {
  return (
    <section aria-labelledby="perguntas" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
      <CabecaSecao id="perguntas" sobretitulo="Perguntas" titulo="Perguntas frequentes">
        <p>Não achou a sua? Abra uma issue no GitHub que a gente responde.</p>
      </CabecaSecao>

      <div className="mt-12 space-y-3">
        {PERGUNTAS.map((item) => (
          <details key={item.pergunta} className="group bg-cartao border-linha rounded-2xl border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-lg font-bold sm:p-6 [&::-webkit-details-marker]:hidden">
              {item.pergunta}
              <span
                aria-hidden="true"
                className="bg-fundo grid size-8 shrink-0 place-items-center rounded-full text-xl leading-none transition group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="text-suave -mt-1 max-w-3xl px-5 pb-6 leading-relaxed sm:px-6">
              {item.resposta}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
