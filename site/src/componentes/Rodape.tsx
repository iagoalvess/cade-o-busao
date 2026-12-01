import { LINKS, Pilula } from './base'

export function ChamadaFinal() {
  return (
    <section aria-labelledby="chamada-final" className="mx-auto max-w-[1200px] px-4 pb-20 sm:px-6">
      <div className="bg-texto text-fundo [&_a:focus-visible]:outline-acao grid items-center gap-8 overflow-hidden rounded-[2.5rem] p-8 sm:p-12 md:grid-cols-[1fr_auto]">
        <div>
          <h2 id="chamada-final" className="text-4xl leading-[1.05] sm:text-5xl">
            Sai agora que dá tempo.
          </h2>
          <p className="mt-4 max-w-lg text-lg text-[#e9e4d8]">
            Instale, escolha o seu ponto e deixe o ícone contar os minutos por você.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Pilula href={LINKS.chromeWebStore} externo grande>
              Instalar no Chrome
            </Pilula>
            <Pilula href={LINKS.github} externo variante="claro" grande>
              Ver no GitHub
            </Pilula>
          </div>
        </div>
        <div aria-hidden="true" className="text-acao hidden text-[9rem] leading-none font-extrabold md:block">
          4<span className="text-5xl">min</span>
        </div>
      </div>
    </section>
  )
}

export function Rodape() {
  return (
    <footer className="border-linha border-t">
      <div className="text-suave mx-auto grid max-w-[1200px] gap-8 px-4 py-12 text-sm leading-relaxed sm:px-6 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <p className="text-texto flex items-center gap-2.5 text-base font-extrabold">
            <img src="/simbolo-96.png" alt="" width={32} height={32} className="size-8" />
            Uai, Cadê o Busão?
          </p>
          <p className="mt-3 max-w-sm">
            Projeto independente. Não é um app oficial da Prefeitura de Belo Horizonte, da SUMOB nem das
            empresas de ônibus.
          </p>
        </div>
        <div>
          <p className="text-texto font-bold">Dados</p>
          <p className="mt-2">
            Posição dos ônibus, pontos e linhas:{' '}
            <a
              href={LINKS.dadosPbh}
              target="_blank"
              rel="noopener noreferrer"
              className="text-texto underline"
            >
              Prefeitura de Belo Horizonte, SUMOB
            </a>
            , em dados abertos com licença CC-BY. O tempo mostrado é uma estimativa.
          </p>
        </div>
        <div>
          <p className="text-texto font-bold">Projeto</p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <a
                href={LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="text-texto underline"
              >
                Código no GitHub
              </a>
            </li>
            <li>
              <a
                href={LINKS.release}
                target="_blank"
                rel="noopener noreferrer"
                className="text-texto underline"
              >
                Última versão
              </a>
            </li>
            <li>
              <a href="/privacidade" className="text-texto underline">
                Privacidade
              </a>
            </li>
            <li>
              Feito em BH por{' '}
              <a
                href={LINKS.autor}
                target="_blank"
                rel="noopener noreferrer"
                className="text-texto underline"
              >
                Iago Alves
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  )
}
