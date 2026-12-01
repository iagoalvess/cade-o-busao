// Todos os números do tempo de chegada, num lugar só. Origem: docs/algoritmo-eta.md (rodada 1, meio-dia).
// A rodada 2 (pico) só troca valores aqui.
export const PARAMETROS_ETA = {
  /** GPS a menos disto do ponto = ônibus no ponto (verdade de campo do backtest). */
  raioGpsM: 35,
  /** Zona de chegada pelo DT: [dist − zonaAntesM, dist + zonaDepoisM] (p5 e p95 de DT − dist no ponto). */
  zonaAntesM: 350,
  zonaDepoisM: 286,
  /** Queda de DT maior que isto = viagem nova. */
  quedaViagemNovaM: 300,
  /** Depois de trocar de SV sem zerar o DT, ignora o ônibus até o DT ficar abaixo disto. */
  dtRecomecoM: 500,
  /** DT abaixo disto com VL = 0 = parado no terminal. */
  terminalDtM: 150,
  /** DT a menos disto do fim do padrão = fim de linha (fora da lista). */
  fimDeLinhaM: 300,
  /** Janela dos tempos de trecho observados (D30) e de memória dos veículos. */
  janelaMs: 30 * 60_000,
  /** Quantos tempos recentes por trecho entram na mediana. */
  amostrasPorTrecho: 3,
  /** Cruzamento só é interpolado entre leituras com até este intervalo. */
  intervaloMaxCruzamentoMs: 180_000,
  /** Sem perfil nem histórico: 15 km/h. */
  velocidadeReservaMs: 15 / 3.6,
  /** O aviso "hora de sair" usa segundos × isto (p80 do erro relativo). */
  margemAviso: 0.85,
  /** Resposta do feed com menos que esta fração da mediana recente é parcial e descartada. */
  fracaoMinimaResposta: 0.9,
  /** Quantas respostas boas entram na mediana. */
  respostasNaMediana: 5,
  /** Sem histórico de respostas, menos linhas que isto = parcial. */
  minimoLinhasSemHistorico: 1500,
  /** Alvo que some sem ter passado vira "sem sinal" depois disto e é seguido até `alvoSumidoMaxMs`. */
  alvoSemSinalMs: 60_000,
  alvoSumidoMaxMs: 3 * 60_000,
  maximoDeChegadas: 3,
} as const
