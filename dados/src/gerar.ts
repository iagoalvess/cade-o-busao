// Transforma o GTFS estático da PBH + a bdlinha no JSON que a extensão empacota:
// extensao/public/dados/bh.json (formato DadosBH, ver extensao/utils/tipos-dados.ts e docs/fase-0.md).
//
// Uso: npm run gerar -w dados [-- --gtfs <zip ou pasta> --bdlinha <csv>]
// Também lê GTFS_BH e BDLINHA_BH. Sem nada, baixa as fontes oficiais para dados/.cache/.

import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { lerBdlinha } from './bdlinha.ts'
import {
  type ParadaLida,
  type Registro,
  type ViagemResumida,
  distValida,
  dividirCsv,
  lerCsv,
  resumirViagem,
  segundos,
} from './gtfs.ts'
import {
  type Calibracao,
  type PadraoMontado,
  type PontoShape,
  type Sequencia,
  type ViagemGtfs,
  CALIBRACAO_PADRAO,
  associarNl,
  distPelaShape,
  montarDados,
  montarPadroes,
} from './padroes.ts'

const URL_GTFS = 'https://s3.amazonaws.com/mobilibus-uploads/gtfs/GTFSBHTRANS.zip'
const URL_BDLINHA =
  'https://ckan.pbh.gov.br/dataset/730aaa4b-d14c-4755-aed6-433cb0ad9430/resource/150bddd0-9a2c-4731-ade9-54aa56717fb6/download/bhtrans_bdlinha.csv'
/** Agência do sistema convencional: a única que aparece no feed param=C (fase 0, item 6). */
const AGENCIA_CONVENCIONAL = '37926'

const RAIZ_DADOS = resolve(import.meta.dirname, '..')
const CACHE = join(RAIZ_DADOS, '.cache')
const SAIDA = resolve(RAIZ_DADOS, '../extensao/public/dados/bh.json')
/** Caminhos relativos valem a partir de onde o npm foi chamado (o npm -w roda dentro de dados/). */
const deOndeChamou = (caminho: string) => resolve(process.env.INIT_CWD ?? process.cwd(), caminho)

async function baixar(url: string, destino: string): Promise<string> {
  mkdirSync(CACHE, { recursive: true })
  // O CKAN da PBH às vezes responde 504; tenta de novo antes de desistir.
  for (let tentativa = 1; ; tentativa++) {
    console.log(`baixando ${url}`)
    const resposta = await fetch(url)
    if (resposta.ok) {
      writeFileSync(destino, Buffer.from(await resposta.arrayBuffer()))
      return destino
    }
    if (tentativa >= 3) throw new Error(`${url} respondeu ${resposta.status}`)
    console.log(`respondeu ${resposta.status}, tentando de novo...`)
  }
}

/** Pasta com os .txt do GTFS. O zip é aberto com o tar do Windows (bsdtar) ou com o unzip. */
function pastaGtfs(caminho: string): string {
  if (statSync(caminho).isDirectory()) return caminho
  const pasta = join(CACHE, basename(caminho).replace(/\.zip$/i, ''))
  mkdirSync(pasta, { recursive: true })
  if (process.platform === 'win32') {
    const tar = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
    execFileSync(tar, ['-xf', caminho, '-C', pasta], { stdio: 'inherit' })
  } else {
    execFileSync('unzip', ['-o', '-q', caminho, '-d', pasta], { stdio: 'inherit' })
  }
  return pasta
}

function lerTxt(pasta: string, arquivo: string): Registro[] {
  return lerCsv(readFileSync(join(pasta, arquivo), 'utf8'))
}

function lerCalibracao(): Calibracao {
  const arquivo = join(RAIZ_DADOS, 'calibracao.json')
  if (!existsSync(arquivo)) return CALIBRACAO_PADRAO
  return JSON.parse(readFileSync(arquivo, 'utf8')) as Calibracao
}

/** Lê o stop_times.txt linha a linha. Ele vem agrupado por trip_id e em ordem de stop_sequence. */
async function lerStopTimes(
  arquivo: string,
  viagens: Map<string, ViagemGtfs>,
): Promise<{ resumos: ViagemResumida[]; sequencias: Map<string, Sequencia> }> {
  const resumos: ViagemResumida[] = []
  const sequencias = new Map<string, Sequencia>()
  // Uma só cópia de cada chave: são ~100 mil viagens e a chave tem centenas de caracteres.
  const chaves = new Map<string, string>()
  let col: Map<string, number> | undefined
  let tripAtual = ''
  let paradas: ParadaLida[] = []

  const fechar = () => {
    const viagem = viagens.get(tripAtual)
    if (viagem && paradas.length > 0) {
      const resumo = resumirViagem(tripAtual, viagem.shapeId, paradas)
      const chave = chaves.get(resumo.chave)
      if (chave) resumo.chave = chave
      else chaves.set(resumo.chave, resumo.chave)
      // Guarda a distância da primeira viagem da sequência; troca se ela vier quebrada e esta não.
      const distKm = paradas.map((p) => p.distKm)
      const sequencia = sequencias.get(resumo.chave)
      if (!sequencia || (!distValida(sequencia.distKm) && distValida(distKm))) {
        sequencias.set(resumo.chave, { pontos: paradas.map((p) => p.stopId), distKm })
      }
      resumos.push(resumo)
    }
    paradas = []
  }

  const linhas = createInterface({ input: createReadStream(arquivo, 'utf8'), crlfDelay: Infinity })
  for await (const linha of linhas) {
    if (!col) {
      col = new Map(dividirCsv(linha.replace(/^\uFEFF/, '')).map((nome, i) => [nome.trim(), i]))
      continue
    }
    if (linha === '') continue
    const c = dividirCsv(linha)
    const tripId = c[col.get('trip_id') ?? -1] ?? ''
    if (tripId !== tripAtual) {
      fechar()
      tripAtual = tripId
    }
    if (!viagens.has(tripId)) continue
    const chegada = c[col.get('arrival_time') ?? -1] || c[col.get('departure_time') ?? -1] || ''
    paradas.push({
      stopId: c[col.get('stop_id') ?? -1] ?? '',
      chegada: segundos(chegada),
      distKm: Number(c[col.get('shape_dist_traveled') ?? -1] ?? 0),
    })
  }
  fechar()
  return { resumos, sequencias }
}

/** Refaz a distância dos padrões cuja viagem veio com shape_dist_traveled quebrado. Devolve os ids. */
function corrigirPelaShape(pasta: string, padroes: PadraoMontado[], stops: Map<string, Registro>): string[] {
  const quebrados = padroes.filter((p) => !distValida(p.dist))
  if (quebrados.length === 0) return []
  const ids = new Set(quebrados.map((p) => p.shapeId))
  const shapes = new Map<string, (PontoShape & { seq: number })[]>()
  for (const s of lerTxt(pasta, 'shapes.txt')) {
    const id = s.shape_id ?? ''
    if (!ids.has(id)) continue
    const lista = shapes.get(id) ?? []
    lista.push({
      lat: Number(s.shape_pt_lat),
      lon: Number(s.shape_pt_lon),
      km: Number(s.shape_dist_traveled),
      seq: Number(s.shape_pt_sequence),
    })
    shapes.set(id, lista)
  }
  for (const p of quebrados) {
    const shape = (shapes.get(p.shapeId) ?? []).toSorted((a, b) => a.seq - b.seq)
    const coords = p.pontos.map((id) => ({
      lat: Number(stops.get(id)?.stop_lat),
      lon: Number(stops.get(id)?.stop_lon),
    }))
    const km = distPelaShape(coords, shape, (p.dist[0] ?? 0) / 1000 / p.fator)
    p.dist = km.map((k) => Math.round(k * 1000 * p.fator))
  }
  return quebrados.map((p) => p.id)
}

async function main() {
  const { values } = parseArgs({
    options: { gtfs: { type: 'string' }, bdlinha: { type: 'string' }, saida: { type: 'string' } },
  })
  const origemGtfs =
    values.gtfs ?? process.env.GTFS_BH ?? (await baixar(URL_GTFS, join(CACHE, 'GTFSBHTRANS.zip')))
  const origemBdlinha =
    values.bdlinha ??
    process.env.BDLINHA_BH ??
    (await baixar(URL_BDLINHA, join(CACHE, 'bhtrans_bdlinha.csv')))
  const saida = values.saida ? deOndeChamou(values.saida) : SAIDA

  const pasta = pastaGtfs(deOndeChamou(origemGtfs))
  const arquivoBdlinha = deOndeChamou(origemBdlinha)
  console.log(`GTFS: ${pasta}\nbdlinha: ${arquivoBdlinha}`)
  const calibracao = lerCalibracao()

  const versao = lerTxt(pasta, 'feed_info.txt')[0]?.feed_version?.trim() ?? ''
  const rotasPorId = new Map(
    lerTxt(pasta, 'routes.txt')
      .filter((r) => r.agency_id === AGENCIA_CONVENCIONAL)
      .map((r) => [r.route_id ?? '', r]),
  )
  const rotasPorNumero = new Map([...rotasPorId.values()].map((r) => [(r.route_short_name ?? '').trim(), r]))

  const viagens = new Map<string, ViagemGtfs>()
  for (const t of lerTxt(pasta, 'trips.txt')) {
    const rota = rotasPorId.get(t.route_id ?? '')
    if (!rota) continue
    const tripId = t.trip_id ?? ''
    viagens.set(tripId, {
      tripId,
      rota: (rota.route_short_name ?? '').trim(),
      sufixo: (t.trip_short_name ?? '').trim(),
      sentido: t.direction_id === '1' ? 1 : 0,
      shapeId: t.shape_id ?? '',
      destino: (t.trip_headsign ?? '').trim(),
    })
  }
  const stops = new Map(lerTxt(pasta, 'stops.txt').map((s) => [s.stop_id ?? '', s]))

  console.log(`lendo stop_times.txt (${viagens.size} viagens do convencional)...`)
  const { resumos, sequencias } = await lerStopTimes(join(pasta, 'stop_times.txt'), viagens)

  const padroes = montarPadroes(viagens, resumos, sequencias, calibracao)
  const corrigidos = corrigirPelaShape(pasta, padroes, stops)
  const bdlinha = lerBdlinha(new TextDecoder('latin1').decode(readFileSync(arquivoBdlinha)))
  const { semPadrao, reserva } = associarNl(padroes, bdlinha)
  const dados = montarDados(versao, new Date().toISOString(), padroes, stops, rotasPorNumero)

  mkdirSync(resolve(saida, '..'), { recursive: true })
  const json = JSON.stringify(dados)
  writeFileSync(saida, json)

  const semNl = padroes.filter((p) => p.nl.length === 0)
  console.log(`\n${saida}`)
  console.log(`versão ${versao}, calibração global ${calibracao.global}`)
  console.log(
    `pontos: ${dados.pontos.length}  linhas: ${dados.linhas.length}  padrões: ${dados.padroes.length}`,
  )
  console.log(`tamanho: ${(Buffer.byteLength(json) / 1024 / 1024).toFixed(2)} MB`)
  console.log(
    `padrões do GTFS sem NL na bdlinha (descartados): ${semNl.length} ${semNl.map((p) => p.id).join(' ')}`,
  )
  console.log(
    `padrões com distância refeita pela shape (shape_dist_traveled quebrado): ${corrigidos.join(' ') || '-'}`,
  )
  const quebrados = dados.padroes.filter((p) => !distValida(p.dist))
  if (quebrados.length > 0)
    console.log(`ATENÇÃO, dist ainda decrescente: ${quebrados.map((p) => p.id).join(' ')}`)
  console.log(
    `NL ligados à sublinha principal da rota (sublinha fora do GTFS, reserva): ${reserva.length}, ex.: ${reserva
      .slice(0, 10)
      .map((b) => `${b.nl}=${b.linha}`)
      .join(' ')}`,
  )
  console.log(`NL da bdlinha sem padrão: ${semPadrao.length}`)
  for (const motivo of new Set(semPadrao.map((s) => s.motivo))) {
    const lista = semPadrao.filter((s) => s.motivo === motivo)
    const amostra = lista.length > 30 ? lista.slice(0, 15) : lista
    const exemplos = amostra.map((s) => `${s.linha.nl}=${s.linha.linha}`).join(' ')
    console.log(`  ${motivo}: ${lista.length}${amostra.length < lista.length ? ', ex.:' : ''} ${exemplos}`)
  }
}

await main()
