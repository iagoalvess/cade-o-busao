// Horário de Brasília. O Brasil não tem horário de verão desde 2019, então o fuso é fixo em UTC−3.
const FUSO_BRASILIA_MS = -3 * 60 * 60 * 1000
const MINUTO_MS = 60_000
const DIA_MIN = 24 * 60

/** Lê o `HR` do feed (`AAAAMMDDhhmmss`, horário de Brasília) e devolve epoch em ms, ou null se inválido. */
export function lerHorarioFeed(hr: string): number | null {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(hr.trim())
  if (!m) return null
  const [ano, mes, dia, hora, minuto, segundo] = m.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ]
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || hora > 23 || minuto > 59 || segundo > 59) return null
  return Date.UTC(ano, mes - 1, dia, hora, minuto, segundo) - FUSO_BRASILIA_MS
}

/** Minutos desde 00:00 em Brasília (0–1439). */
export function minutosDoDia(agora: number): number {
  const local = Math.floor((agora + FUSO_BRASILIA_MS) / MINUTO_MS)
  return ((local % DIA_MIN) + DIA_MIN) % DIA_MIN
}

/** "HH:MM" em Brasília. */
export function formatarHora(instante: number): string {
  const min = minutosDoDia(instante)
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** Lê "HH:MM" e devolve minutos desde 00:00, ou null se inválido. */
export function lerHoraMinuto(texto: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}
