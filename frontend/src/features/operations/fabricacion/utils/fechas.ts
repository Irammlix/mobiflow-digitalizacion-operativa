/* ===== Utilidades de fecha en America/Lima ===== */

export function aISO(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

function fechaActualLima(): { anio: number; mes: number; dia: number } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  return {
    anio: Number(partes.find((p) => p.type === 'year')?.value ?? NaN),
    mes: Number(partes.find((p) => p.type === 'month')?.value ?? NaN),
    dia: Number(partes.find((p) => p.type === 'day')?.value ?? NaN),
  }
}

export function hoyLimaISO(): string {
  const f = fechaActualLima()
  return aISO(f.anio, f.mes, f.dia)
}

export function sumarDiasISO(iso: string, dias: number): string {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return aISO(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, fecha.getUTCDate())
}

/** Lunes de la semana actual en America/Lima (YYYY-MM-DD). */
export function lunesSemanaLimaISO(): string {
  const f = fechaActualLima()
  const fecha = new Date(Date.UTC(f.anio, f.mes - 1, f.dia))
  const diasDesdeLunes = (fecha.getUTCDay() + 6) % 7
  fecha.setUTCDate(fecha.getUTCDate() - diasDesdeLunes)
  return aISO(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, fecha.getUTCDate())
}

/** Domingo de la semana actual en America/Lima (YYYY-MM-DD). */
export function domingoSemanaLimaISO(): string {
  return sumarDiasISO(lunesSemanaLimaISO(), 6)
}

/** Convierte "YYYY-MM-DD" a "DD/MM/YYYY"; devuelve "—" si no es válido. */
export function fechaDateOnly(valor: string | null | undefined): string {
  const [anio, mes, dia] = (valor ?? '').slice(0, 10).split('-')
  if (!anio || !mes || !dia) return '—'
  return `${dia}/${mes}/${anio}`
}
