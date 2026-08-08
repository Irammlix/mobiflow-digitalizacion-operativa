import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import {
  actualizarContactoCliente,
  completarDocumentoCliente,
  listarClientes,
  obtenerCliente,
} from '../../sales/services/customerService'
import type { ClienteLista } from '../../sales/types/sale.types'
import { guardarNavegacion, leerNavegacion } from '../../../../lib/navigationState'
import { mayusculas } from '../../../dashboard/utils/format'
import '../ClientesPage.css'

const TAMANO_PAGINA = 20

type Segmento = 'dni_ce' | 'ruc'

interface FiltrosConsulta {
  segmento: Segmento
  tipoDocumento: string
  termino: string
}

interface VistaDetalleProps {
  cliente: ClienteLista
  editandoContacto: boolean
  completandoDocumento: boolean
  contacto: { celular: string; correo: string }
  documentoCompletar: { tipo: 'dni' | 'ce'; numero: string }
  errorForm: string | null
  guardando: boolean
  hayCambiosContacto: boolean
  onCambiarContacto: (campo: 'celular' | 'correo', valor: string) => void
  onCambiarDocumentoCompletar: (campo: 'tipo' | 'numero', valor: string) => void
  onIniciarEditarContacto: () => void
  onCancelarEditarContacto: () => void
  onIniciarCompletarDocumento: () => void
  onCancelarCompletarDocumento: () => void
  onGuardarContacto: () => void
  onGuardarCompletar: () => void
  onVolver: () => void
}

function etiquetaDocumento(tipo: string): string {
  switch (tipo) {
    case 'dni':
      return 'DNI'
    case 'ce':
      return 'CE'
    case 'ruc':
      return 'RUC'
    case 'sin_documento':
      return 'SIN DOCUMENTO'
    default:
      return mayusculas(tipo)
  }
}

function nombreTipoCliente(tipo: string): string {
  return tipo === 'corporativo' ? 'CORPORATIVO' : 'PARTICULAR'
}

function validarDocumentoNuevo(tipo: string, numero: string): string | null {
  const valor = numero.trim()
  if (valor === '') return 'Ingresa el número de documento'
  if (tipo === 'dni' && !/^\d{8}$/.test(valor)) {
    return 'El DNI debe tener exactamente 8 dígitos'
  }
  if (tipo === 'ce' && !/^[a-zA-Z0-9]{1,11}$/.test(valor)) {
    return 'El CE debe tener entre 1 y 11 caracteres alfanuméricos'
  }
  return null
}

function VistaDetalle({
  cliente,
  editandoContacto,
  completandoDocumento,
  contacto,
  documentoCompletar,
  errorForm,
  guardando,
  hayCambiosContacto,
  onCambiarContacto,
  onCambiarDocumentoCompletar,
  onIniciarEditarContacto,
  onCancelarEditarContacto,
  onIniciarCompletarDocumento,
  onCancelarCompletarDocumento,
  onGuardarContacto,
  onGuardarCompletar,
  onVolver,
}: VistaDetalleProps) {
  const esGenerico = cliente.esGenerico
  const tieneDocumento = cliente.tipoDocumento !== 'sin_documento'
  const puedeCompletar = !esGenerico && !tieneDocumento

  const errorDocumentoCompletar =
    documentoCompletar.tipo === 'dni' || documentoCompletar.tipo === 'ce'
      ? validarDocumentoNuevo(documentoCompletar.tipo, documentoCompletar.numero)
      : null

  return (
    <>
      <header className="clientes__encabezado">
        <div>
          <h2 className="clientes__titulo">Detalle de cliente</h2>
          <p className="clientes__subtitulo">{mayusculas(cliente.nombre)}</p>
        </div>
        <div className="clientes__acciones">
          <button
            type="button"
            className="clientes__boton-secundario"
            onClick={onVolver}
            disabled={guardando}
          >
            Volver a Clientes
          </button>
          {!esGenerico && !editandoContacto && (
            <button
              type="button"
              className="clientes__boton-primario"
              onClick={onIniciarEditarContacto}
              disabled={guardando || completandoDocumento}
            >
              Editar contacto
            </button>
          )}
          {puedeCompletar && !completandoDocumento && (
            <button
              type="button"
              className="clientes__boton-primario"
              onClick={onIniciarCompletarDocumento}
              disabled={guardando || editandoContacto}
            >
              Completar documento
            </button>
          )}
        </div>
      </header>

      {esGenerico && (
        <div className="clientes__aviso" role="status">
          Cliente genérico del sistema
        </div>
      )}

      <section className="clientes__panel">
        <h3 className="clientes__panel-titulo">Datos del cliente</h3>

        {editandoContacto ? (
          <>
            <div className="clientes__form clientes-detalle__form">
              <label className="clientes__campo">
                <span className="clientes__etiqueta">Celular</span>
                <input
                  type="text"
                  className="clientes__input"
                  value={contacto.celular}
                  onChange={(e) => onCambiarContacto('celular', e.target.value)}
                  inputMode="numeric"
                  maxLength={15}
                  autoComplete="off"
                />
              </label>
              <label className="clientes__campo">
                <span className="clientes__etiqueta">Correo</span>
                <input
                  type="email"
                  className="clientes__input"
                  value={contacto.correo}
                  onChange={(e) => onCambiarContacto('correo', e.target.value)}
                  autoComplete="off"
                />
              </label>
            </div>

            {errorForm !== null && (
              <p className="clientes__aviso-rango" role="alert">
                {errorForm}
              </p>
            )}

            <div className="clientes__acciones">
              <button
                type="button"
                className="clientes__boton-primario"
                onClick={onGuardarContacto}
                disabled={!hayCambiosContacto || guardando}
              >
                {guardando ? 'Guardando...' : 'Guardar contacto'}
              </button>
              <button
                type="button"
                className="clientes__boton-secundario"
                onClick={onCancelarEditarContacto}
                disabled={guardando}
              >
                Cancelar
              </button>
            </div>
          </>
        ) : (
          <dl className="clientes-detalle__datos">
            <div className="clientes-detalle__dato">
              <dt>Nombre o razón social</dt>
              <dd>{mayusculas(cliente.nombre)}</dd>
            </div>
            <div className="clientes-detalle__dato">
              <dt>Tipo de documento</dt>
              <dd>{etiquetaDocumento(cliente.tipoDocumento)}</dd>
            </div>
            <div className="clientes-detalle__dato">
              <dt>Número de documento</dt>
              <dd>{mayusculas(cliente.numeroDocumento) || '—'}</dd>
            </div>
            <div className="clientes-detalle__dato">
              <dt>Celular</dt>
              <dd>{cliente.celular || '—'}</dd>
            </div>
            <div className="clientes-detalle__dato">
              <dt>Correo</dt>
              <dd>{cliente.correo || '—'}</dd>
            </div>
            <div className="clientes-detalle__dato">
              <dt>Tipo de cliente</dt>
              <dd>{nombreTipoCliente(cliente.tipoCliente)}</dd>
            </div>
          </dl>
        )}
      </section>

      {puedeCompletar && completandoDocumento && (
        <section className="clientes__panel">
          <h3 className="clientes__panel-titulo">Completar documento</h3>
          <p className="clientes__nota">
            Asigna un DNI o CE al cliente una sola vez. El número de documento se conserva en el
            mismo registro y su historial.
          </p>
          <div className="clientes__radio" role="radiogroup" aria-label="Tipo de documento">
            <label
              className={`clientes__radio-opcion${
                documentoCompletar.tipo === 'dni' ? ' clientes__radio-opcion--activa' : ''
              }`}
            >
              <input
                type="radio"
                name="tipo-documento-nuevo"
                value="dni"
                checked={documentoCompletar.tipo === 'dni'}
                onChange={() => onCambiarDocumentoCompletar('tipo', 'dni')}
                disabled={guardando}
              />
              <span>DNI</span>
            </label>
            <label
              className={`clientes__radio-opcion${
                documentoCompletar.tipo === 'ce' ? ' clientes__radio-opcion--activa' : ''
              }`}
            >
              <input
                type="radio"
                name="tipo-documento-nuevo"
                value="ce"
                checked={documentoCompletar.tipo === 'ce'}
                onChange={() => onCambiarDocumentoCompletar('tipo', 'ce')}
                disabled={guardando}
              />
              <span>CE</span>
            </label>
          </div>
          <label className="clientes__campo">
            <span className="clientes__etiqueta">Número de documento</span>
            <input
              type="text"
              className="clientes__input"
              value={documentoCompletar.numero}
              onChange={(e) => onCambiarDocumentoCompletar('numero', e.target.value)}
              inputMode={documentoCompletar.tipo === 'dni' ? 'numeric' : 'text'}
              maxLength={documentoCompletar.tipo === 'dni' ? 8 : 11}
              autoComplete="off"
            />
          </label>
          {errorDocumentoCompletar !== null && (
            <p className="clientes__aviso-rango" role="alert">
              {errorDocumentoCompletar}
            </p>
          )}
          {errorForm !== null && (
            <p className="clientes__aviso-rango" role="alert">
              {errorForm}
            </p>
          )}
          <div className="clientes__acciones">
            <button
              type="button"
              className="clientes__boton-primario"
              onClick={onGuardarCompletar}
              disabled={guardando || errorDocumentoCompletar !== null}
            >
              {guardando ? 'Guardando...' : 'Guardar documento'}
            </button>
            <button
              type="button"
              className="clientes__boton-secundario"
              onClick={onCancelarCompletarDocumento}
              disabled={guardando}
            >
              Cancelar
            </button>
          </div>
        </section>
      )}
    </>
  )
}

interface ClientesPageProps {
  token: string
  onVolver: () => void
  onCerrarSesion: () => void
}

export function ClientesPage({ token, onVolver, onCerrarSesion }: ClientesPageProps) {
  const [filtros, setFiltros] = useState<FiltrosConsulta>({
    segmento: 'dni_ce',
    tipoDocumento: '',
    termino: '',
  })
  const [buscarTexto, setBuscarTexto] = useState('')
  const [pagina, setPagina] = useState(1)

  const [clientes, setClientes] = useState<ClienteLista[]>([])
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [haConsultado, setHaConsultado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [detalle, setDetalle] = useState<ClienteLista | null>(null)
  const [verDetalleActivo, setVerDetalleActivo] = useState(false)
  const [editandoContacto, setEditandoContacto] = useState(false)
  const [completandoDocumento, setCompletandoDocumento] = useState(false)
  const [contacto, setContacto] = useState({ celular: '', correo: '' })
  const [documentoCompletar, setDocumentoCompletar] = useState({
    tipo: 'dni' as 'dni' | 'ce',
    numero: '',
  })
  const [errorForm, setErrorForm] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const consultandoRef = useRef(false)

  const consultar = useCallback(async () => {
    if (consultandoRef.current) return

    consultandoRef.current = true
    setCargando(true)
    setError(null)

    try {
      // Segmento DNI/CE: "Todos" envía el grupo dni_ce (excluye RUC).
      const tipoDocumento =
        filtros.segmento === 'ruc' ? 'ruc' : filtros.tipoDocumento || 'dni_ce'

      const res = await listarClientes(token, {
        buscar: filtros.termino,
        tipoDocumento,
        pagina,
        tamanoPagina: TAMANO_PAGINA,
      })

      setClientes(res.clientes)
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
        setError('No se pudo cargar los clientes')
      }
    } finally {
      consultandoRef.current = false
      setCargando(false)
      setHaConsultado(true)
    }
  }, [filtros, pagina, token, onCerrarSesion])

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

  const onBuscarKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    setFiltros((prev) => ({ ...prev, termino: buscarTexto.trim() }))
    setPagina(1)
  }

  const cambiarSegmento = (segmento: Segmento) => {
    setBuscarTexto('')
    setFiltros({ segmento, tipoDocumento: '', termino: '' })
    setPagina(1)
    setDetalle(null)
    setVerDetalleActivo(false)
  }

  const cambiarTipoDocumento = (valor: string) => {
    setFiltros((prev) => ({ ...prev, tipoDocumento: valor }))
    setPagina(1)
  }

  const verDetalle = (cliente: ClienteLista) => {
    setDetalle(cliente)
    setContacto({ celular: cliente.celular ?? '', correo: cliente.correo ?? '' })
    setDocumentoCompletar({ tipo: 'dni', numero: '' })
    setEditandoContacto(false)
    setCompletandoDocumento(false)
    setErrorForm(null)
    setVerDetalleActivo(true)
    guardarNavegacion({ seccion: 'Operaciones', vista: 'Clientes', id: cliente.idCliente })
  }

  const restaurarDetalle = async (idCliente: string) => {
    try {
      const cliente = await obtenerCliente(token, idCliente)
      setDetalle(cliente as ClienteLista)
      setContacto({ celular: cliente.celular ?? '', correo: cliente.correo ?? '' })
      setDocumentoCompletar({ tipo: 'dni', numero: '' })
      setEditandoContacto(false)
      setCompletandoDocumento(false)
      setErrorForm(null)
      setVerDetalleActivo(true)
      guardarNavegacion({ seccion: 'Operaciones', vista: 'Clientes', id: idCliente })
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      // La vista guardada ya no es válida: se vuelve a la pantalla principal.
      guardarNavegacion({ seccion: 'Operaciones', vista: 'Clientes' })
      setVerDetalleActivo(false)
      setDetalle(null)
    }
  }

  // Restaura el detalle guardado al recargar el navegador.
  useEffect(() => {
    const estado = leerNavegacion()
    if (estado?.seccion !== 'Operaciones' || estado.vista !== 'Clientes' || !estado.id) return
    void restaurarDetalle(estado.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const volverDeDetalle = () => {
    setVerDetalleActivo(false)
    setDetalle(null)
    setEditandoContacto(false)
    setCompletandoDocumento(false)
    setErrorForm(null)
    guardarNavegacion({ seccion: 'Operaciones', vista: 'Clientes' })
  }

  const actualizarFila = (actualizado: ClienteLista) => {
    setClientes((prev) =>
      prev.map((c) => (c.idCliente === actualizado.idCliente ? actualizado : c)),
    )
  }

  const hayCambiosContacto =
    detalle !== null &&
    (contacto.celular.trim() !== (detalle.celular ?? '') ||
      contacto.correo.trim() !== (detalle.correo ?? ''))

  const guardarContacto = async () => {
    if (detalle === null) return
    if (contacto.celular.trim() === '' && contacto.correo.trim() === '') {
      setErrorForm('Indica al menos un dato para actualizar.')
      return
    }
    setGuardando(true)
    setErrorForm(null)
    try {
      const actualizado = await actualizarContactoCliente(token, detalle.idCliente, {
        celular: contacto.celular.trim() || undefined,
        correo: contacto.correo.trim() || undefined,
      })
      const fila = actualizado as ClienteLista
      setDetalle(fila)
      actualizarFila(fila)
      setEditandoContacto(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      setErrorForm(err instanceof ApiError ? err.message : 'No se pudo actualizar el contacto')
    } finally {
      setGuardando(false)
    }
  }

  const guardarDocumentoCompletar = async () => {
    if (detalle === null) return
    const errorDoc = validarDocumentoNuevo(documentoCompletar.tipo, documentoCompletar.numero)
    if (errorDoc !== null) {
      setErrorForm(errorDoc)
      return
    }
    setGuardando(true)
    setErrorForm(null)
    try {
      const actualizado = await completarDocumentoCliente(token, detalle.idCliente, {
        tipoDocumento: documentoCompletar.tipo,
        numeroDocumento: documentoCompletar.numero.trim(),
      })
      const fila = actualizado as ClienteLista
      setDetalle(fila)
      actualizarFila(fila)
      setCompletandoDocumento(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      setErrorForm(err instanceof ApiError ? err.message : 'No se pudo completar el documento')
    } finally {
      setGuardando(false)
    }
  }

  if (verDetalleActivo && detalle !== null) {
    return (
      <div className="clientes">
        <VistaDetalle
          cliente={detalle}
          editandoContacto={editandoContacto}
          completandoDocumento={completandoDocumento}
          contacto={contacto}
          documentoCompletar={documentoCompletar}
          errorForm={errorForm}
          guardando={guardando}
          hayCambiosContacto={hayCambiosContacto}
          onCambiarContacto={(campo, valor) =>
            setContacto((prev) => ({ ...prev, [campo]: valor }))
          }
          onCambiarDocumentoCompletar={(campo, valor) => {
            setDocumentoCompletar((prev) =>
              campo === 'tipo'
                ? { ...prev, tipo: valor as 'dni' | 'ce' }
                : { ...prev, numero: valor },
            )
          }}
          onIniciarEditarContacto={() => {
            setContacto({
              celular: detalle.celular ?? '',
              correo: detalle.correo ?? '',
            })
            setCompletandoDocumento(false)
            setErrorForm(null)
            setEditandoContacto(true)
          }}
          onCancelarEditarContacto={() => {
            setEditandoContacto(false)
            setErrorForm(null)
          }}
          onIniciarCompletarDocumento={() => {
            setDocumentoCompletar({ tipo: 'dni', numero: '' })
            setCompletandoDocumento(true)
            setEditandoContacto(false)
            setErrorForm(null)
          }}
          onCancelarCompletarDocumento={() => {
            setCompletandoDocumento(false)
            setErrorForm(null)
          }}
          onGuardarContacto={() => void guardarContacto()}
          onGuardarCompletar={() => void guardarDocumentoCompletar()}
          onVolver={volverDeDetalle}
        />
      </div>
    )
  }

  return (
    <div className="clientes">
      <header className="clientes__encabezado">
        <div>
          <h2 className="clientes__titulo">Clientes</h2>
          <p className="clientes__subtitulo">Consulta y administra la cartera de clientes</p>
        </div>
        <button type="button" className="clientes__boton-secundario" onClick={onVolver}>
          Volver a Operaciones
        </button>
      </header>

      <div className="clientes__segmentado" role="radiogroup" aria-label="Tipo de cliente">
        <label
          className={`clientes__segmentado-opcion${
            filtros.segmento === 'dni_ce' ? ' clientes__segmentado-opcion--activa' : ''
          }`}
        >
          <input
            type="radio"
            name="segmento"
            value="dni_ce"
            checked={filtros.segmento === 'dni_ce'}
            onChange={() => cambiarSegmento('dni_ce')}
            disabled={cargando}
          />
          <span>DNI / CE</span>
        </label>
        <label
          className={`clientes__segmentado-opcion${
            filtros.segmento === 'ruc' ? ' clientes__segmentado-opcion--activa' : ''
          }`}
        >
          <input
            type="radio"
            name="segmento"
            value="ruc"
            checked={filtros.segmento === 'ruc'}
            onChange={() => cambiarSegmento('ruc')}
            disabled={cargando}
          />
          <span>RUC</span>
        </label>
      </div>

      <section className="clientes__panel clientes__filtros">
        <div className="clientes__filtros-fila">
          <label className="clientes__campo clientes__campo-buscar">
            <span className="clientes__etiqueta">Buscador</span>
            <input
              type="text"
              className="clientes__input"
              value={buscarTexto}
              onChange={(e) => setBuscarTexto(e.target.value)}
              onKeyDown={onBuscarKeyDown}
              placeholder={
                filtros.segmento === 'ruc'
                  ? 'Buscar por RUC o razón social'
                  : 'Buscar por DNI, CE, nombre o celular'
              }
              disabled={cargando}
              autoComplete="off"
            />
          </label>
          {filtros.segmento === 'dni_ce' && (
            <label className="clientes__campo">
              <span className="clientes__etiqueta">Filtro de documento</span>
              <select
                className="clientes__select"
                value={filtros.tipoDocumento}
                onChange={(e) => cambiarTipoDocumento(e.target.value)}
                disabled={cargando}
              >
                <option value="">Todos</option>
                <option value="dni">DNI</option>
                <option value="ce">CE</option>
                <option value="sin_documento">Sin documento</option>
              </select>
            </label>
          )}
        </div>
      </section>

      <section className="clientes__panel clientes__tabla-panel">
        <div className="clientes__tabla-encabezado">
          <h3 className="clientes__panel-titulo">Listado</h3>
          {cargando && (
            <span className="clientes__cargando-texto" role="status">
              Actualizando...
            </span>
          )}
        </div>

        {cargando && !haConsultado ? (
          <div className="clientes__carga" role="status">
            Cargando clientes...
          </div>
        ) : error !== null ? (
          <div className="clientes__error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="clientes__boton-primario"
              onClick={() => void consultar()}
            >
              Reintentar
            </button>
          </div>
        ) : clientes.length === 0 ? (
          <div className="clientes__vacio">
            No se encontraron clientes para los filtros seleccionados
          </div>
        ) : (
          <>
            <div className="clientes__tabla-contenedor">
              <table className="clientes__tabla">
                <thead>
                  <tr>
                    <th scope="col" className="clientes__col-numero">
                      N°
                    </th>
                    <th scope="col">Documento</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Celular</th>
                    <th scope="col" className="clientes__col-correo">
                      Correo
                    </th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {clientes.map((c, indice) => (
                    <tr key={c.idCliente}>
                      <td data-label="N°" className="clientes__col-numero">
                        {indice + 1 + (pagina - 1) * TAMANO_PAGINA}
                      </td>
                      <td data-label="Documento">{mayusculas(c.numeroDocumento) || 'Sin documento'}</td>
                      <td data-label="Cliente">
                        <strong className="clientes__nombre">{mayusculas(c.nombre)}</strong>
                      </td>
                      <td data-label="Celular">{c.celular || '—'}</td>
                      <td data-label="Correo" className="clientes__col-correo">
                        {c.correo || '—'}
                      </td>
                      <td data-label="Tipo">{nombreTipoCliente(c.tipoCliente)}</td>
                      <td data-label="Acción">
                        <button
                          type="button"
                          className="clientes__ver-detalle"
                          onClick={() => verDetalle(c)}
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="clientes__paginacion" aria-label="Paginación de clientes">
              <div className="clientes__paginacion-info">
                <span>
                  Página {pagina} de {totalPaginas}
                </span>
                <span>
                  {totalRegistros} {totalRegistros === 1 ? 'cliente' : 'clientes'} ·{' '}
                  {TAMANO_PAGINA} por página
                </span>
              </div>
              <div className="clientes__paginacion-botones">
                <button
                  type="button"
                  className="clientes__boton-secundario"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={cargando || pagina <= 1}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="clientes__boton-secundario"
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
