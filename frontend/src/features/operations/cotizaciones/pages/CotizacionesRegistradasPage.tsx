import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { soles, fechaCorta, mayusculas } from '../../../dashboard/utils/format'
import {
  buscarCotizacion,
  listarCotizaciones,
  obtenerPdfCotizacion,
} from '../../sales/services/salesService'
import type {
  CotizacionDetalle,
  CotizacionLista,
  DetalleCotizacion,
} from '../../sales/types/sale.types'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { descargarBlob } from '../../../../lib/download'
import '../CotizacionesRegistradasPage.css'

const TAMANO_PAGINA = 20

type Periodo = 'hoy' | 'semana' | 'rango'

interface FiltrosConsulta {
  periodo: Periodo
  fechaDesde: string
  fechaHasta: string
  estado: string
  termino: string
}

interface VistaDetalleProps {
  detalle: CotizacionDetalle
  onDescargarPdf: () => void
  descargandoPdf: boolean
  errorPdf: string | null
  onVolver: () => void
}

function aISO(anio: number, mes: number, dia: number): string {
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

function fechaLimaISO(): string {
  const f = fechaActualLima()
  return aISO(f.anio, f.mes, f.dia)
}

function lunesSemanaLimaISO(): string {
  const f = fechaActualLima()
  const fecha = new Date(Date.UTC(f.anio, f.mes - 1, f.dia))
  const diasDesdeLunes = (fecha.getUTCDay() + 6) % 7
  fecha.setUTCDate(fecha.getUTCDate() - diasDesdeLunes)
  return aISO(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, fecha.getUTCDate())
}

function fechaDateOnly(valor: string): string {
  const [anio, mes, dia] = (valor ?? '').slice(0, 10).split('-')
  if (!anio || !mes || !dia) return '—'
  return `${dia}/${mes}/${anio}`
}

function nombreEstado(estado: string): string {
  switch (estado) {
    case 'vigente':
      return 'VIGENTE'
    case 'expirada':
      return 'EXPIRADA'
    case 'pendiente_autorizacion':
      return 'PENDIENTE DE AUTORIZACIÓN'
    case 'convertida_venta':
      return 'CONVERTIDA EN VENTA'
    default:
      return mayusculas(estado)
  }
}

function claseEstado(estado: string): string {
  switch (estado) {
    case 'vigente':
      return 'vigente'
    case 'expirada':
      return 'expirada'
    case 'pendiente_autorizacion':
      return 'pendiente'
    case 'convertida_venta':
      return 'convertida'
    default:
      return 'otro'
  }
}

function tipoResponsableTexto(tipo: string): string {
  return tipo === 'administrador' ? 'ADMINISTRADOR' : 'VENDEDOR'
}

function etiquetaDocumento(tipo: string): string {
  if (tipo === 'dni') return 'DNI'
  if (tipo === 'ruc') return 'RUC'
  if (tipo === 'ce') return 'CE'
  return 'SIN DOCUMENTO'
}

function documentoCliente(cliente: CotizacionDetalle['cliente']): string {
  if (cliente.esGenerico) return '—'
  if (!cliente.numeroDocumento) return '—'
  return `${etiquetaDocumento(cliente.tipoDocumento)} ${mayusculas(cliente.numeroDocumento)}`
}

function etiquetaTipoItem(detalle: DetalleCotizacion): string {
  return detalle.tipoItem === 'mueble_personalizado' ? 'MUEBLE' : 'SILLA'
}

function nombreProducto(detalle: DetalleCotizacion): string {
  if (detalle.tipoItem === 'mueble_personalizado') {
    return detalle.modeloNombreLibre ?? 'Mueble personalizado'
  }
  return detalle.modeloSilla ?? detalle.modeloNombreLibre ?? 'Silla'
}

function descripcionDetalle(detalle: DetalleCotizacion): string {
  if (detalle.tipoItem === 'mueble_personalizado') {
    return [
      detalle.medidas ? `Medidas: ${detalle.medidas}` : '',
      detalle.material ? `Material: ${detalle.material}` : '',
      detalle.color ? `Color: ${detalle.color}` : '',
      detalle.especificaciones,
      detalle.detalleAdicional ? `Detalle adicional: ${detalle.detalleAdicional}` : '',
    ]
      .filter((x) => x !== '')
      .join(' · ')
  }
  return [
    detalle.nombreCategoriaSilla ?? detalle.categoriaLibre,
    detalle.modeloSilla ?? detalle.modeloNombreLibre,
    detalle.color ? `Color: ${detalle.color}` : '',
    detalle.especificaciones,
  ]
    .filter((x) => x !== '')
    .join(' · ')
}

function EtiquetaEstado({ estado }: { estado: string }) {
  return (
    <span className={`estado-badge estado-badge--${claseEstado(estado)}`}>
      {nombreEstado(estado)}
    </span>
  )
}

function VistaDetalle({
  detalle,
  onDescargarPdf,
  descargandoPdf,
  errorPdf,
  onVolver,
}: VistaDetalleProps) {
  const baseImponible = detalle.montoTotal / 1.18
  const igv = detalle.montoTotal - baseImponible
  const nombreCliente = detalle.cliente.esGenerico
    ? 'Cliente sin identificar'
    : mayusculas(detalle.cliente.nombre)

  return (
    <>
      <header className="cotizaciones__encabezado">
        <div>
          <h2 className="cotizaciones__titulo">Detalle de cotización</h2>
          <p className="cotizaciones__subtitulo">
            Información completa de la cotización {mayusculas(detalle.codigo)}
          </p>
        </div>
        <div className="cotizaciones__acciones">
          <button
            type="button"
            className="cotizaciones__boton-secundario"
            onClick={onVolver}
            disabled={descargandoPdf}
          >
            Volver a Cotizaciones
          </button>
          <button
            type="button"
            className="cotizaciones__boton-primario"
            onClick={onDescargarPdf}
            disabled={descargandoPdf}
          >
            {descargandoPdf ? 'Generando PDF...' : 'Descargar PDF'}
          </button>
        </div>
      </header>

      {errorPdf !== null && (
        <div className="cotizaciones__aviso" role="alert">
          {errorPdf}
        </div>
      )}

      <section className="cotizaciones__panel">
        <h3 className="cotizaciones__panel-titulo">Datos del documento</h3>
        <dl className="cotizaciones-detalle__datos">
          <div className="cotizaciones-detalle__dato">
            <dt>Código</dt>
            <dd>{mayusculas(detalle.codigo)}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Estado</dt>
            <dd>
              <EtiquetaEstado estado={detalle.estado} />
            </dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Fecha de registro</dt>
            <dd>{fechaCorta(detalle.fechaRegistro)}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Fecha de expiración</dt>
            <dd>{fechaDateOnly(detalle.fechaExpiracion)}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Cliente</dt>
            <dd>{nombreCliente}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Documento</dt>
            <dd>{documentoCliente(detalle.cliente)}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Celular</dt>
            <dd>{detalle.cliente.celular || '—'}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Correo</dt>
            <dd>{detalle.cliente.correo || '—'}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Responsable</dt>
            <dd>{detalle.nombreResponsable || '—'}</dd>
          </div>
          <div className="cotizaciones-detalle__dato">
            <dt>Tipo de responsable</dt>
            <dd>{tipoResponsableTexto(detalle.tipoResponsable)}</dd>
          </div>
          {detalle.codigoCotizacionOrigen && (
            <div className="cotizaciones-detalle__dato">
              <dt>Código de cotización de origen</dt>
              <dd>{mayusculas(detalle.codigoCotizacionOrigen)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="cotizaciones__panel">
        <h3 className="cotizaciones__panel-titulo">Productos</h3>
        <div className="cotizaciones__tabla-contenedor cotizaciones-detalle__tabla-contenedor">
          <table className="cotizaciones__tabla cotizaciones-detalle__tabla">
            <thead>
              <tr>
                <th scope="col">Cantidad</th>
                <th scope="col">Producto</th>
                <th scope="col">Detalle</th>
                <th scope="col">Precio unitario</th>
                <th scope="col">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {detalle.detalles.map((item, indice) => (
                <tr key={indice}>
                  <td data-label="Cantidad">{item.cantidad}</td>
                  <td data-label="Producto">
                    <span className="cotizaciones-detalle__tipo">{etiquetaTipoItem(item)}</span>
                    <strong className="cotizaciones-detalle__nombre">
                      {nombreProducto(item)}
                    </strong>
                  </td>
                  <td data-label="Detalle">
                    <span className="cotizaciones-detalle__detalle">
                      {descripcionDetalle(item)}
                    </span>
                  </td>
                  <td data-label="Precio unitario">{soles(item.precioUnitario)}</td>
                  <td data-label="Subtotal">
                    <strong className="cotizaciones-detalle__subtotal">
                      {soles(item.subtotal)}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="cotizaciones-detalle__totales">
          <div className="cotizaciones-detalle__total-fila">
            <dt>Base imponible</dt>
            <dd>{soles(baseImponible)}</dd>
          </div>
          <div className="cotizaciones-detalle__total-fila">
            <dt>IGV incluido</dt>
            <dd>{soles(igv)}</dd>
          </div>
          <div className="cotizaciones-detalle__total-fila cotizaciones-detalle__total-grande">
            <dt>Total</dt>
            <dd>{soles(detalle.montoTotal)}</dd>
          </div>
        </dl>
      </section>
    </>
  )
}

const PERIODOS: { valor: Periodo; etiqueta: string }[] = [
  { valor: 'hoy', etiqueta: 'Hoy' },
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'rango', etiqueta: 'Rango de fechas' },
]

interface CotizacionesRegistradasPageProps {
  token: string
  onVolver: () => void
  onCerrarSesion: () => void
}

export function CotizacionesRegistradasPage({
  token,
  onVolver,
  onCerrarSesion,
}: CotizacionesRegistradasPageProps) {
  const hoy = fechaLimaISO()

  const [filtros, setFiltros] = useState<FiltrosConsulta>({
    periodo: 'hoy',
    fechaDesde: hoy,
    fechaHasta: hoy,
    estado: '',
    termino: '',
  })
  const [buscarTexto, setBuscarTexto] = useState('')
  const [pagina, setPagina] = useState(1)

  const [cotizaciones, setCotizaciones] = useState<CotizacionLista[]>([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [haConsultado, setHaConsultado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [detalleActivo, setDetalleActivo] = useState(false)
  const [detalle, setDetalle] = useState<CotizacionDetalle | null>(null)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [errorDetalle, setErrorDetalle] = useState<string | null>(null)
  const [descargandoPdf, setDescargandoPdf] = useState(false)
  const [errorPdf, setErrorPdf] = useState<string | null>(null)

  const consultandoRef = useRef(false)

  const rangoError = useCallback((): string | null => {
    if (filtros.periodo !== 'rango') return null
    if (filtros.fechaDesde === '' || filtros.fechaHasta === '') {
      return 'Indica las fechas Desde y Hasta del rango.'
    }
    if (filtros.fechaDesde > filtros.fechaHasta) {
      return 'La fecha Hasta no puede ser anterior a Desde.'
    }
    return null
  }, [filtros])

  const consultar = useCallback(async () => {
    if (consultandoRef.current) return

    const rango = rangoError()
    if (rango !== null) return

    let fechaInicio: string | undefined
    let fechaFin: string | undefined

    if (filtros.periodo === 'hoy') {
      fechaInicio = fechaLimaISO()
      fechaFin = fechaInicio
    } else if (filtros.periodo === 'semana') {
      fechaInicio = lunesSemanaLimaISO()
      fechaFin = fechaLimaISO()
    } else {
      fechaInicio = filtros.fechaDesde
      fechaFin = filtros.fechaHasta
    }

    consultandoRef.current = true
    setCargando(true)
    setError(null)

    try {
      const res = await listarCotizaciones(token, {
        fechaInicio,
        fechaFin,
        estado: filtros.estado === '' ? undefined : filtros.estado,
        buscar: filtros.termino,
        pagina,
        tamanoPagina: TAMANO_PAGINA,
      })

      setCotizaciones(res.cotizaciones)
      setTotalRegistros(res.totalRegistros)
      setTotalPaginas(res.totalPaginas)

      if (res.totalPaginas === 0) {
        if (pagina !== 1) setPagina(1)
      } else if (pagina > res.totalPaginas) {
        setPagina(res.totalPaginas)
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.status === 403) {
        setError(err.message)
      } else {
        setError('No se pudo cargar las cotizaciones')
      }
    } finally {
      consultandoRef.current = false
      setCargando(false)
      setHaConsultado(true)
    }
  }, [filtros, pagina, token, onCerrarSesion, rangoError])

  useEffect(() => {
    void consultar()
  }, [consultar])

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setFiltros((prev) => {
        if (prev.termino === buscarTexto.trim()) return prev
        return { ...prev, termino: buscarTexto.trim() }
      })
      setPagina(1)
    }, 350)
    return () => clearTimeout(temporizador)
  }, [buscarTexto])

  const aplicarFiltros = useCallback((parcial: Partial<FiltrosConsulta>) => {
    setFiltros((prev) => ({ ...prev, ...parcial }))
    setPagina(1)
  }, [])

  const cambiarPeriodo = (valor: Periodo) => {
    aplicarFiltros({ periodo: valor })
  }

  const onBuscarKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    setFiltros((prev) => ({ ...prev, termino: buscarTexto.trim() }))
    setPagina(1)
  }

  const abrirDetalle = async (codigo: string, esRestauracion = false) => {
    setDetalleActivo(true)
    setDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    setCargandoDetalle(true)
    try {
      const d = await buscarCotizacion(token, codigo)
      setDetalle(d)
      guardarNavegacion({ seccion: 'Operaciones', vista: 'Cotizaciones registradas', id: codigo })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (esRestauracion) {
        // La vista guardada ya no es válida: se vuelve a la pantalla principal.
        guardarNavegacion({ seccion: 'Operaciones', vista: 'Cotizaciones registradas' })
        setDetalleActivo(false)
        setDetalle(null)
      } else {
        setErrorDetalle(
          err instanceof ApiError && err.message
            ? err.message
            : 'No se pudo cargar el detalle de la cotización',
        )
      }
    } finally {
      setCargandoDetalle(false)
    }
  }

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (
      estado?.seccion !== 'Operaciones' ||
      estado.vista !== 'Cotizaciones registradas' ||
      !estado.id
    ) {
      return
    }
    void abrirDetalle(estado.id, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const descargarPdf = async () => {
    if (detalle === null) return
    setDescargandoPdf(true)
    setErrorPdf(null)
    try {
      const blob = await obtenerPdfCotizacion(token, detalle.codigo)
      descargarBlob(blob, `cotizacion-${detalle.codigo}.pdf`)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      setErrorPdf('No se pudo generar el PDF')
    } finally {
      setDescargandoPdf(false)
    }
  }

  const volverDeDetalle = () => {
    setDetalleActivo(false)
    setDetalle(null)
    setErrorDetalle(null)
    setErrorPdf(null)
    guardarNavegacion({ seccion: 'Operaciones', vista: 'Cotizaciones registradas' })
  }

  if (detalleActivo) {
    return (
      <div className="cotizaciones">
        {cargandoDetalle ? (
          <div className="cotizaciones__carga" role="status">
            Cargando detalle de la cotización...
          </div>
        ) : errorDetalle !== null ? (
          <div className="cotizaciones__error" role="alert">
            <p>{errorDetalle}</p>
            <button
              type="button"
              className="cotizaciones__boton-primario"
              onClick={volverDeDetalle}
            >
              Volver a Cotizaciones
            </button>
          </div>
        ) : detalle !== null ? (
          <VistaDetalle
            detalle={detalle}
            onDescargarPdf={() => void descargarPdf()}
            descargandoPdf={descargandoPdf}
            errorPdf={errorPdf}
            onVolver={volverDeDetalle}
          />
        ) : null}
      </div>
    )
  }

  const avisoRango = rangoError()

  return (
    <div className="cotizaciones">
      <header className="cotizaciones__encabezado">
        <div>
          <h2 className="cotizaciones__titulo">Cotizaciones registradas</h2>
          <p className="cotizaciones__subtitulo">
            Consulta el historial de cotizaciones y sus estados
          </p>
        </div>
        <button
          type="button"
          className="cotizaciones__boton-secundario"
          onClick={onVolver}
        >
          Volver a Operaciones
        </button>
      </header>

      <section className="cotizaciones__panel cotizaciones__filtros">
        <div className="cotizaciones__filtros-fila">
          <div className="cotizaciones__campo">
            <span className="cotizaciones__etiqueta">Período</span>
            <div className="cotizaciones__radio" role="radiogroup" aria-label="Período">
              {PERIODOS.map((p) => (
                <label
                  key={p.valor}
                  className={`cotizaciones__radio-opcion${
                    filtros.periodo === p.valor ? ' cotizaciones__radio-opcion--activa' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="periodo"
                    value={p.valor}
                    checked={filtros.periodo === p.valor}
                    onChange={() => cambiarPeriodo(p.valor)}
                    disabled={cargando}
                  />
                  <span>{p.etiqueta}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="cotizaciones__campo">
            <span className="cotizaciones__etiqueta">Buscador</span>
            <input
              type="text"
              className="cotizaciones__input"
              value={buscarTexto}
              onChange={(e) => setBuscarTexto(e.target.value)}
              onKeyDown={onBuscarKeyDown}
              placeholder="Código, documento o cliente"
              disabled={cargando}
              autoComplete="off"
            />
          </label>

          <label className="cotizaciones__campo">
            <span className="cotizaciones__etiqueta">Estado</span>
            <select
              className="cotizaciones__select"
              value={filtros.estado}
              onChange={(e) => aplicarFiltros({ estado: e.target.value })}
              disabled={cargando}
            >
              <option value="">Todos</option>
              <option value="vigente">Vigente</option>
              <option value="expirada">Expirada</option>
              <option value="pendiente_autorizacion">Pendiente de autorización</option>
              <option value="convertida_venta">Convertida en venta</option>
            </select>
          </label>
        </div>

        {filtros.periodo === 'rango' && (
          <div className="cotizaciones__filtros-fila cotizaciones__rango">
            <label className="cotizaciones__campo">
              <span className="cotizaciones__etiqueta">Desde</span>
              <input
                type="date"
                className="cotizaciones__input"
                value={filtros.fechaDesde}
                onChange={(e) => aplicarFiltros({ fechaDesde: e.target.value })}
                disabled={cargando}
              />
            </label>
            <label className="cotizaciones__campo">
              <span className="cotizaciones__etiqueta">Hasta</span>
              <input
                type="date"
                className="cotizaciones__input"
                value={filtros.fechaHasta}
                onChange={(e) => aplicarFiltros({ fechaHasta: e.target.value })}
                disabled={cargando}
              />
            </label>
          </div>
        )}
        {avisoRango !== null && (
          <p className="cotizaciones__aviso-rango" role="alert">
            {avisoRango}
          </p>
        )}
      </section>

      <section className="cotizaciones__panel cotizaciones__tabla-panel">
        <div className="cotizaciones__tabla-encabezado">
          <h3 className="cotizaciones__panel-titulo">Listado</h3>
          {cargando && (
            <span className="cotizaciones__cargando-texto" role="status">
              Actualizando...
            </span>
          )}
        </div>

        {cargando && !haConsultado ? (
          <div className="cotizaciones__carga" role="status">
            Cargando cotizaciones...
          </div>
        ) : error !== null ? (
          <div className="cotizaciones__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="cotizaciones__boton-primario"
              onClick={() => void consultar()}
            >
              Reintentar
            </button>
          </div>
        ) : cotizaciones.length === 0 ? (
          <div className="cotizaciones__vacio">
            No se encontraron cotizaciones para los filtros seleccionados
          </div>
        ) : (
          <>
            <div className="cotizaciones__tabla-contenedor">
              <table className="cotizaciones__tabla">
                <thead>
                  <tr>
                    <th scope="col">Código</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Cliente</th>
                    <th scope="col" className="cotizaciones__col-responsable">
                      Responsable
                    </th>
                    <th scope="col" className="cotizaciones__col-expiracion">
                      Expiración
                    </th>
                    <th scope="col" className="cotizaciones__col-total">
                      Total
                    </th>
                    <th scope="col">Estado</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {cotizaciones.map((c) => (
                    <tr key={c.idCotizacion}>
                      <td data-label="Código">
                        <strong className="cotizaciones__codigo">{mayusculas(c.codigo)}</strong>
                      </td>
                      <td data-label="Fecha">{fechaCorta(c.fechaRegistro)}</td>
                      <td data-label="Cliente">{mayusculas(c.nombreCliente)}</td>
                      <td data-label="Responsable" className="cotizaciones__col-responsable">
                        {c.nombreResponsable || '—'}
                      </td>
                      <td data-label="Expiración" className="cotizaciones__col-expiracion">
                        {fechaDateOnly(c.fechaExpiracion)}
                      </td>
                      <td data-label="Total" className="cotizaciones__col-total">
                        <strong>{soles(c.montoTotal)}</strong>
                      </td>
                      <td data-label="Estado">
                        <EtiquetaEstado estado={c.estado} />
                      </td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="cotizaciones__ver-detalle"
                          onClick={() => void abrirDetalle(c.codigo)}
                          disabled={cargandoDetalle}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="cotizaciones__paginacion" aria-label="Paginación de cotizaciones">
              <div className="cotizaciones__paginacion-info">
                <span>
                  Página {pagina} de {totalPaginas}
                </span>
                <span>
                  {totalRegistros} {totalRegistros === 1 ? 'cotización' : 'cotizaciones'} ·{' '}
                  {TAMANO_PAGINA} por página
                </span>
              </div>
              <div className="cotizaciones__paginacion-botones">
                <button
                  type="button"
                  className="cotizaciones__boton-secundario"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={cargando || pagina <= 1}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="cotizaciones__boton-secundario"
                  onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                  disabled={cargando || pagina >= totalPaginas}
                >
                  Siguiente
                </button>
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  )
}
