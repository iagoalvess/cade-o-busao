import { CabecaSecao, Numero } from './base'
import { Demonstracao } from './Demonstracao'

const PASSOS = [
  {
    titulo: 'Escolha o ponto',
    texto: 'Busque pelo endereço ou pelo bairro, do jeito que você fala: "Afonso Pena 1500".',
  },
  {
    titulo: 'Escolha a linha',
    texto: 'Aparecem só as linhas que passam naquele ponto. Marque a sua e diga quanto tempo leva a pé.',
  },
  {
    titulo: 'Receba os minutos e o aviso',
    texto: 'O ícone mostra quantos minutos faltam. Quando der a hora de sair, o Chrome avisa.',
  },
]

export function ComoFunciona() {
  return (
    <section aria-labelledby="como-funciona" className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
      <CabecaSecao
        id="como-funciona"
        sobretitulo="Como funciona"
        titulo={
          <>
            Configura uma vez. Depois é só <span className="sublinhado">olhar</span>.
          </>
        }
      >
        <p>
          Você continua no que estava fazendo. O número no canto da tela diminui e, na hora certa, chega o
          aviso para levantar.
        </p>
      </CabecaSecao>

      <ol className="mt-12 grid gap-4 md:grid-cols-3">
        {PASSOS.map((passo, i) => (
          <li key={passo.titulo} className="bg-cartao border-linha rounded-3xl border p-6">
            <Numero n={i + 1} />
            <h3 className="mt-5 text-xl">{passo.titulo}</h3>
            <p className="text-suave mt-2 leading-relaxed">{passo.texto}</p>
          </li>
        ))}
      </ol>

      <div className="border-linha mt-6 rounded-[2rem] border bg-[#ece6d9] p-4 sm:p-8">
        <Demonstracao />
      </div>
    </section>
  )
}
