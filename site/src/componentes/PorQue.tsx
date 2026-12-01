import { CabecaSecao } from './base'

const MOTIVOS = [
  {
    titulo: 'Só faz uma coisa',
    texto: 'Sem mapa, sem notícia, sem tela de propaganda. Um número no ícone e um aviso na hora de sair.',
  },
  {
    titulo: 'Dados abertos da PBH, ao vivo',
    texto:
      'A posição dos ônibus vem direto do feed público da Prefeitura, atualizado a cada meio minuto enquanto você acompanha.',
  },
  {
    titulo: 'Sem servidor, sem cadastro, sem coleta',
    texto: 'A extensão fala direto com a PBH. Seu ponto e sua linha ficam salvos só no seu navegador.',
  },
  {
    titulo: 'Feito em BH',
    texto: 'Pensado para quem pega busão aqui, passa o dia no computador e só quer saber a hora de levantar.',
  },
]

export function PorQue() {
  return (
    <section aria-labelledby="por-que" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
      <CabecaSecao
        id="por-que"
        sobretitulo="Por que é diferente"
        titulo={
          <>
            Um número. <span className="sublinhado">Uma decisão.</span>
          </>
        }
      >
        <p>
          Os apps de ônibus têm mil telas. Aqui é uma resposta só: quantos minutos faltam e se já dá para
          sair.
        </p>
      </CabecaSecao>

      <div className="mt-12 grid items-center gap-8 lg:grid-cols-[1fr_320px]">
        <ul className="grid gap-4 sm:grid-cols-2">
          {MOTIVOS.map((m) => (
            <li key={m.titulo} className="bg-cartao border-linha rounded-3xl border p-6">
              <span aria-hidden="true" className="bg-acao block h-2 w-8 rounded-full" />
              <h3 className="mt-4 text-xl">{m.titulo}</h3>
              <p className="text-suave mt-2 leading-relaxed">{m.texto}</p>
            </li>
          ))}
        </ul>
        <img
          src="/mascote/correndo.webp"
          alt="O Busão correndo, com linhas de velocidade atrás: é a hora de sair para o ponto."
          width={640}
          height={640}
          loading="lazy"
          className="mx-auto w-56 lg:w-full"
        />
      </div>
    </section>
  )
}
