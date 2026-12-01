// Contrato entre dados/ (gera) e extensao/ (lê): extensao/public/dados/bh.json.
// Mudou aqui, muda nos dois lados. Origem e regras: docs/fase-0.md.

export interface DadosBH {
  /** feed_version do GTFS usado (ex.: "202611301906") */
  versao: string
  /** ISO 8601 da geração */
  geradoEm: string
  pontos: Ponto[]
  linhas: Linha[]
  padroes: Padrao[]
}

export interface Ponto {
  /** stop_id do GTFS */
  id: string
  /** stop_name do GTFS (costuma ser o endereço) */
  nome: string
  lat: number
  lon: number
}

export interface Linha {
  /** route_short_name, ex.: "9202" */
  numero: string
  /** route_long_name, ex.: "Pompéia / Jardim América" */
  nome: string
  /** route_color do GTFS sem "#", ex.: "012841" (convencional) ou "BED000" (MOVE) */
  cor: string
}

/** Uma sublinha num sentido: a sequência de pontos que um ônibus do feed percorre. */
export interface Padrao {
  /** ex.: "9202-01:0" (sublinha:sentido) */
  id: string
  /** numero da Linha, ex.: "9202" */
  linha: string
  /** Linha da bdlinha, ex.: "9202-01" */
  sublinha: string
  /** códigos NL do feed que caem nesta sublinha (via bdlinha) */
  nl: number[]
  /** direction_id do GTFS. Feed: SV=1 → 0, SV=2 → 1; rota de sentido único usa 0 para qualquer SV 1/2 */
  sentido: 0 | 1
  /** trip_headsign, ex.: "Jardim América" */
  destino: string
  /** fator de calibração já aplicado em `dist` (DT ≈ shape_dist × 1000 × fator) */
  fator: number
  /** stop_id em ordem de passagem */
  pontos: string[]
  /** metros na rota de cada ponto, já calibrados para comparar direto com o DT do feed */
  dist: number[]
  /** tempos programados (stop_times) por faixa horária, para estimar velocidade sem histórico */
  perfis: PerfilHorario[]
}

export interface PerfilHorario {
  /** minutos desde 00:00 do início e fim da faixa, ex.: [360, 540] = 06:00–09:00 */
  faixa: [number, number]
  /** segundos programados desde o primeiro ponto, alinhado com `pontos` */
  t: number[]
}
