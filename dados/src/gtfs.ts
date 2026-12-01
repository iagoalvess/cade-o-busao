// Leitura pura de CSV do GTFS: nada aqui abre arquivo.

export type Registro = Record<string, string>

/** Divide uma linha de CSV (vírgula), respeitando aspas ("Rua Oeste, 519"). */
export function dividirCsv(linha: string, separador = ','): string[] {
  if (!linha.includes('"')) return linha.split(separador)
  const campos: string[] = []
  let atual = ''
  let entreAspas = false
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]
    if (entreAspas) {
      if (c === '"' && linha[i + 1] === '"') {
        atual += '"'
        i++
      } else if (c === '"') entreAspas = false
      else atual += c
    } else if (c === '"') entreAspas = true
    else if (c === separador) {
      campos.push(atual)
      atual = ''
    } else atual += c
  }
  campos.push(atual)
  return campos
}

/** Lê um CSV pequeno inteiro (com cabeçalho) em registros. */
export function lerCsv(texto: string, separador = ','): Registro[] {
  const linhas = texto.replace(/^﻿/, '').split(/\r?\n/)
  const cabecalho = dividirCsv(linhas[0] ?? '', separador).map((c) => c.trim())
  const registros: Registro[] = []
  for (const linha of linhas.slice(1)) {
    if (linha.trim() === '') continue
    const campos = dividirCsv(linha, separador)
    const registro: Registro = {}
    cabecalho.forEach((nome, i) => (registro[nome] = campos[i] ?? ''))
    registros.push(registro)
  }
  return registros
}

/** "25:10:30" → segundos desde 00:00 do dia de serviço (pode passar de 86400). */
export function segundos(hora: string): number {
  const [h = 0, m = 0, s = 0] = hora.trim().split(':').map(Number)
  return h * 3600 + m * 60 + s
}

export interface ParadaLida {
  stopId: string
  /** arrival_time em segundos */
  chegada: number
  /** shape_dist_traveled em km */
  distKm: number
}

/** Uma viagem do stop_times já resumida: a sequência de pontos fica numa tabela à parte. */
export interface ViagemResumida {
  tripId: string
  /** chave da sequência (shape + pontos), ver `chaveSequencia` */
  chave: string
  /** segundos desde 00:00 no primeiro ponto */
  inicio: number
  /** segundos desde o primeiro ponto, um por ponto */
  t: number[]
}

export function chaveSequencia(shapeId: string, pontos: string[]): string {
  return `${shapeId}|${pontos.join(' ')}`
}

/** Paradas de uma viagem (na ordem de stop_sequence) → resumo com tempos relativos. */
export function resumirViagem(tripId: string, shapeId: string, paradas: ParadaLida[]): ViagemResumida {
  const inicio = paradas[0]?.chegada ?? 0
  return {
    tripId,
    chave: chaveSequencia(
      shapeId,
      paradas.map((p) => p.stopId),
    ),
    inicio,
    t: paradas.map((p) => p.chegada - inicio),
  }
}

/** shape_dist_traveled tem que crescer ao longo da viagem; algumas viagens do GTFS da PBH vêm com zeros no meio. */
export function distValida(distKm: number[]): boolean {
  return distKm.every((d, i) => Number.isFinite(d) && (i === 0 || d >= (distKm[i - 1] ?? 0)))
}
