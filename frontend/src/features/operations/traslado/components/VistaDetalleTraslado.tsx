import { useRef, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { mayusculas } from '../../../dashboard/utils/format'
import { actualizarEstadoTraslado } from '../services/trasladoService'
import type { PedidoTrasladoDetalle } from '../types/traslado.types'
import { fechaDateOnly } from '../../fabricacion/utils/fechas'

function estadoVisible(pedido: PedidoTrasladoDetalle): { texto: string; clase: string } {
  if (pedido.estado === 'pendiente') {
    if (pedido.puedePrepararse) return { texto: 'POR PREPARAR', clase: 'por-preparar' }
    return { texto: 'EN FABRICACIÓN', clase: 'en-fabricacion' }
  }
  if (pedido.estado === 'listo') return { texto: 'LISTO PARA TRASLADAR', clase: 'listo-para-trasladar' }
  return { texto: 'RECIBIDO EN TIENDA', clase: 'recibido-en-tienda' }
}

function texto(valor: string | null | undefined): string {
  return valor && valor.trim() !== '' ? valor : '—'
}

function nombreProducto(p: {
  tipoItem: string
  modeloSilla: string | null
  categoriaLibre: string | null
  nombreMueble: string | null
}): string {
  if (p.tipoItem === 'mueble_personalizado') {
    return `Mueble · ${texto(p.nombreMueble)}`
  }
  const modelo = texto(p.modeloSilla)
  const categoria = texto(p.categoriaLibre)
  if (modelo !== '—' && categoria !== '—') return `Silla · ${modelo} (${categoria})`
  return `Silla · ${modelo}`
}

interface VistaDetalleTrasladoProps {
  token: string
  pedido: PedidoTrasladoDetalle
  onCerrarSesion: () => void
  onVolver: () => void
  onEstadoCambiado: () => void
}

export function VistaDetalleTraslado({
  token,
  pedido,
  onCerrarSesion,
  onVolver,
  onEstadoCambiado,
}: VistaDetalleTrasladoProps) {
  const [modalAccion, setModalAccion] = useState<'listo' | 'despachado' | null>(null)
  const [cambiando, setCambiando] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const enCurso = useRef(false)

  const estado = estadoVisible(pedido)
  const mostrarDetalleAdicional = pedido.productos.some(
    (p) => texto(p.detalleAdicional) !== '—',
  )

  const ejecutar = async (destino: 'listo' | 'despachado') => {
    if (enCurso.current) return
    enCurso.current = true
    setCambiando(true)
    setErrorAccion(null)
    setModalAccion(null)
    try {
      await actualizarEstadoTraslado(token, [pedido.idPedido], destino)
      onEstadoCambiado()
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onCerrarSesion()
        return
      }
      if (err instanceof ApiError && err.message) {
        setErrorAccion(err.message)
      } else {
        setErrorAccion('No se pudo cambiar el estado. Intente nuevamente.')
      }
    } finally {
      enCurso.current = false
      setCambiando(false)
    }
  }

  return (
    <section className="traslado traslado-detalle">
      <div className="traslado__encabezado">
        <div>
          <h2 className="traslado__titulo">Detalle del pedido</h2>
          <p className="traslado__subtitulo">
            {mayusculas(pedido.numeroPedido)} · {mayusculas(pedido.nombreCliente)}
          </p>
        </div>
        <button type="button" className="traslado__boton-secundario" onClick={onVolver}>
          Volver
        </button>
      </div>

      <div className="traslado__panel">
        <h3 className="traslado__panel-titulo">Datos del pedido</h3>
        <dl className="traslado-detalle__datos">
          <div className="traslado-detalle__dato">
            <dt>N.° de pedido</dt>
            <dd>{mayusculas(pedido.numeroPedido) || '—'}</dd>
          </div>
          <div className="traslado-detalle__dato">
            <dt>Cliente</dt>
            <dd>{mayusculas(pedido.nombreCliente) || '—'}</dd>
          </div>
          <div className="traslado-detalle__dato">
            <dt>Celular</dt>
            <dd>{texto(pedido.celular)}</dd>
          </div>
          <div className="traslado-detalle__dato">
            <dt>Fecha de entrega</dt>
            <dd>{fechaDateOnly(pedido.fechaEntregaComprometida)}</dd>
          </div>
          <div className="traslado-detalle__dato">
            <dt>Estado</dt>
            <dd>
              <span className={`traslado__estado traslado__estado--${estado.clase}`}>
                {estado.texto}
              </span>
            </dd>
          </div>
          {pedido.tieneMuebles && (
            <div className="traslado-detalle__dato">
              <dt>Estado de fabricación</dt>
              <dd>
                <span
                  className={`traslado__estado ${
                    pedido.estadoFabricacion === 'terminado'
                      ? 'traslado__estado--fabricacion-terminada'
                      : 'traslado__estado--en-fabricacion'
                  }`}
                >
                  {pedido.estadoFabricacion === 'terminado'
                    ? 'FABRICACIÓN TERMINADA'
                    : 'EN FABRICACIÓN'}
                </span>
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="traslado__panel">
        <h3 className="traslado__panel-titulo">Productos del pedido</h3>

        <div className="traslado__tabla-contenedor traslado-detalle__tabla-contenedor">
          <table className="traslado__tabla traslado-detalle__tabla">
            <colgroup>
              <col style={{ width: '24%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: mostrarDetalleAdicional ? '17%' : '31%' }} />
              {mostrarDetalleAdicional && <col style={{ width: '14%' }} />}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col">Cantidad</th>
                <th scope="col">Medidas</th>
                <th scope="col">Material</th>
                <th scope="col">Color</th>
                <th scope="col">Especificaciones</th>
                {mostrarDetalleAdicional && <th scope="col">Detalle adicional</th>}
              </tr>
            </thead>
            <tbody>
              {pedido.productos.length === 0 ? (
                <tr>
                  <td colSpan={mostrarDetalleAdicional ? 7 : 6} data-label="Productos">
                    Sin productos registrados
                  </td>
                </tr>
              ) : (
                pedido.productos.map((p) => (
                  <tr key={p.idDetalleVenta}>
                    <td data-label="Producto">
                      <strong>{mayusculas(nombreProducto(p))}</strong>
                    </td>
                    <td data-label="Cantidad">{p.cantidad}</td>
                    <td data-label="Medidas">{texto(p.medidas)}</td>
                    <td data-label="Material">{mayusculas(texto(p.material))}</td>
                    <td data-label="Color">{mayusculas(texto(p.color))}</td>
                    <td data-label="Especificaciones">{texto(p.especificaciones)}</td>
                    {mostrarDetalleAdicional && (
                      <td data-label="Detalle adicional">{texto(p.detalleAdicional)}</td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {errorAccion !== null && (
        <div className="traslado__aviso" role="alert">
          <p>{errorAccion}</p>
        </div>
      )}

      {pedido.estado === 'pendiente' && pedido.puedePrepararse && (
        <div className="traslado-detalle__acciones">
          <button
            type="button"
            className="traslado__boton-primario"
            disabled={cambiando}
            onClick={() => setModalAccion('listo')}
          >
            {cambiando ? 'Cambiando...' : 'Marcar listo'}
          </button>
        </div>
      )}

      {pedido.estado === 'listo' && (
        <div className="traslado-detalle__acciones">
          <button
            type="button"
            className="traslado__boton-primario"
            disabled={cambiando}
            onClick={() => setModalAccion('despachado')}
          >
            {cambiando ? 'Cambiando...' : 'Confirmar llegada a tienda'}
          </button>
        </div>
      )}

      {pedido.estado === 'despachado' && (
        <div className="traslado-detalle__aviso">
          <p>Pedido recibido en tienda. No hay acciones disponibles.</p>
        </div>
      )}

      {modalAccion !== null && (
        <div className="traslado__modal-fondo" role="dialog" aria-modal="true">
          <div className="traslado__modal">
            <h3 className="traslado__modal-titulo">
              {modalAccion === 'listo' ? 'Preparar pedido' : 'Confirmar llegada'}
            </h3>
            <p className="traslado__modal-texto">
              {modalAccion === 'listo'
                ? 'El pedido quedará listo para trasladar.'
                : 'El pedido se marcará como recibido en tienda.'}
            </p>
            <div className="traslado__modal-acciones">
              <button
                type="button"
                className="traslado__boton-secundario"
                disabled={cambiando}
                onClick={() => setModalAccion(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="traslado__boton-primario"
                disabled={cambiando}
                onClick={() => void ejecutar(modalAccion)}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
