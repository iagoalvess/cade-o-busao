// Tabela de linhas da PBH (bhtrans_bdlinha.csv: NumeroLinha;Linha;Nome), já decodificada de ISO-8859-1.

import { lerCsv } from './gtfs.ts'

export interface LinhaBd {
  /** NumeroLinha = NL do feed */
  nl: number
  /** ex.: "9202-01" (sublinha) ou "9202" (linha mãe, sem sufixo) */
  linha: string
  nome: string
  /** route_short_name, ex.: "9202" */
  rota: string
  /** trip_short_name, ex.: "01"; null na linha mãe */
  sufixo: string | null
}

export function lerBdlinha(texto: string): LinhaBd[] {
  return lerCsv(texto, ';').flatMap((r) => {
    const nl = Number(r.NumeroLinha)
    const linha = (r.Linha ?? '').trim()
    if (!Number.isInteger(nl) || linha === '') return []
    const hifen = linha.indexOf('-')
    return [
      {
        nl,
        linha,
        nome: (r.Nome ?? '').trim(),
        rota: hifen < 0 ? linha : linha.slice(0, hifen),
        sufixo: hifen < 0 ? null : linha.slice(hifen + 1),
      },
    ]
  })
}
