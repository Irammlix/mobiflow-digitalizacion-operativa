/** Presenta en mayúsculas valores breves (nombres, códigos, estados). */
export function mayusculas(texto: string | null | undefined): string {
  if (!texto) return ''
  return texto.toUpperCase()
}

export function soles(valor: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(valor)
}

export function fechaCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(fecha)
}

export function fechaHoraCorta(iso: string): string {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''

  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(fecha)
}

export function nombreComprobante(tipo: string): string {
  if (tipo === 'boleta') return 'BOLETA ELECTRÓNICA'
  if (tipo === 'comprobante_interno') return 'BOLETA INTERNA'
  if (tipo === 'factura') return 'FACTURA ELECTRÓNICA'
  if (tipo === 'pendiente_envio_sunat') return 'PENDIENTE SUNAT'
  return mayusculas(tipo)
}

export function claseComprobante(tipo: string): string {
  if (tipo === 'boleta') return 'boleta'
  if (tipo === 'comprobante_interno') return 'interna'
  if (tipo === 'factura') return 'factura'
  return 'otro'
}
