import { Cabecalho } from './componentes/Cabecalho'
import { ComoFunciona } from './componentes/ComoFunciona'
import { Hero } from './componentes/Hero'
import { Instalar } from './componentes/Instalar'
import { Perguntas } from './componentes/Perguntas'
import { PorQue } from './componentes/PorQue'
import { ChamadaFinal, Rodape } from './componentes/Rodape'

export function App() {
  return (
    <>
      <a
        href="#conteudo"
        className="bg-acao text-texto sr-only z-30 rounded-full px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>
      <Cabecalho />
      <main id="conteudo" className="overflow-x-clip">
        <Hero />
        <ComoFunciona />
        <PorQue />
        <Instalar />
        <Perguntas />
        <ChamadaFinal />
      </main>
      <Rodape />
    </>
  )
}
