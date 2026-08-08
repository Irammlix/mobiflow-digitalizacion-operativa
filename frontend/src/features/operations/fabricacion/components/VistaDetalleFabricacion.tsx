import { useRef, useState } from 'react'
import { ApiError } from '../../../auth/types/auth.types'
import { mayusculas } from '../../../dashboard/utils/format'
import { cambiarEstadoFabricacion } from '../services/fabricacionService'
import type { PedidoFabricacion } from '../types/fabricacion.types'
import { fechaDateOnly } from '../utils/fechas'

function etiquetaEstadoFabricacion(estado: string | null | undefined): string {
  if (estado === 'pendiente') return 'PENDIENTE'
  if (estado === 'en_proceso') return 'EN FABRICACIÓN'
  if (estado === 'terminado') return 'TERMINADO'
  return mayusculas(estado ?? '')
}

function claseEstadoFabricacion(estado: string | null | undefined): string {
  if (estado === 'en_proceso') return 'en-fabricacion'
  if (estado === 'terminado') return 'terminado'
  return 'pendiente'
}

function texto(valor: string | null | undefined): string {
  return valor && valor.trim() !== '' ? valor : '—'
}

interface VistaDetalleFabricacionProps {
  token: string
  pedido: PedidoFabricacion
  onCerrarSesion: () => void
  onVolver: () => void
  onEstadoCambiado: (nuevo: { estado: string; estadoFabricacion: string }) => void
}

export function VistaDetalleFabricacion({
  token,
  pedido,
  onCerrarSesion,
  onVolver,
  onEstadoCambiado,
}: VistaDetalleFabricacionProps) {
  const [cambiando, setCambiando] = useState(false)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false)
  const enCurso = useRef(false)

  const estado = pedido.estadoFabricacion ?? 'pendiente'
  const mostrarDetalleAdicional = pedido.muebles.some((m) => texto(m.detalleAdicional) !== '—')

  const ejecutarCambio = async (nuevoEstado: string) => {
    if (enCurso.current) return
    enCurso.current = true
    setCambiando(true)
    setErrorAccion(null)
    setConfirmacionAbierta(false)
    try {
      const respuesta = await cambiarEstadoFabricacion(token, pedido.idPedido, nuevoEstado)
      onEstadoCambiado({
        estado: respuesta.estado,
        estadoFabricacion: respuesta.estadoFabricacion,
      })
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
    <section className="fabricacion fabricacion-detalle">
      <div className="fabricacion__encabezado">
        <div>
          <h2 className="fabricacion__titulo">Detalle del pedido</h2>
          <p className="fabricacion__subtitulo">
            {mayusculas(pedido.numeroPedido)} · {mayusculas(pedido.nombreCliente)}
          </p>
        </div>
        <button type="button" className="fabricacion__boton-secundario" onClick={onVolver}>
          Volver
        </button>
      </div>

      <div className="fabricacion__panel">
        <h3 className="fabricacion__panel-titulo">Datos del pedido</h3>
        <dl className="fabricacion-detalle__datos">
          <div className="fabricacion-detalle__dato">
            <dt>N.° de pedido</dt>
            <dd>{mayusculas(pedido.numeroPedido) || '—'}</dd>
          </div>
          <div className="fabricacion-detalle__dato">
            <dt>Cliente</dt>
            <dd>{mayusculas(pedido.nombreCliente) || '—'}</dd>
          </div>
          <div className="fabricacion-detalle__dato">
            <dt>Fecha de entrega</dt>
            <dd>{fechaDateOnly(pedido.fechaEntregaComprometida)}</dd>
          </div>
          <div className="fabricacion-detalle__dato">
            <dt>Estado de fabricación</dt>
            <dd>
              <span
                className={`fabricacion__estado fabricacion__estado--${claseEstadoFabricacion(estado)}`}
              >
                {etiquetaEstadoFabricacion(estado)}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="fabricacion__panel">
        <h3 className="fabricacion__panel-titulo">Muebles del pedido</h3>

        <div className="fabricacion__tabla-contenedor fabricacion-detalle__tabla-contenedor">
          <table className="fabricacion__tabla fabricacion-detalle__tabla">
            <colgroup>
              <col style={{ width: '15%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: mostrarDetalleAdicional ? '19%' : '41%' }} />
              {mostrarDetalleAdicional && <col style={{ width: '22%' }} />}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Cantidad</th>
                <th scope="col">Medidas</th>
                <th scope="col">Material</th>
                <th scope="col">Color</th>
                <th scope="col">Especificaciones</th>
                {mostrarDetalleAdicional && <th scope="col">Detalle adicional</th>}
              </tr>
            </thead>
            <tbody>
              {pedido.muebles.length === 0 ? (
                <tr>
                  <td colSpan={mostrarDetalleAdicional ? 7 : 6} data-label="Muebles">
                    Sin muebles registrados
                  </td>
                </tr>
              ) : (
                pedido.muebles.map((m) => (
                  <tr key={m.idDetalleVenta}>
                    <td data-label="Nombre">
                      <strong>{mayusculas(texto(m.nombreMueble))}</strong>
                    </td>
                    <td data-label="Cantidad">{m.cantidad}</td>
                    <td data-label="Medidas">{texto(m.medidas)}</td>
                    <td data-label="Material">{mayusculas(texto(m.material))}</td>
                    <td data-label="Color">{mayusculas(texto(m.color))}</td>
                    <td data-label="Especificaciones">{texto(m.especificaciones)}</td>
                    {mostrarDetalleAdicional && (
                      <td data-label="Detalle adicional">{texto(m.detalleAdicional)}</td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {errorAccion !== null && (
        <div className="fabricacion__aviso" role="alert">
          <p>{errorAccion}</p>
        </div>
      )}

      {estado === 'pendiente' && (
        <div className="fabricacion-detalle__acciones">
          <button
            type="button"
            className="fabricacion__boton-primario"
            disabled={cambiando}
            onClick={() => void ejecutarCambio('en_proceso')}
          >
            {cambiando ? 'Cambiando...' : 'Iniciar fabricación'}
          </button>
        </div>
      )}

      {estado === 'en_proceso' && (
        <div className="fabricacion-detalle__acciones">
          <button
            type="button"
            className="fabricacion__boton-primario"
            disabled={cambiando}
            onClick={() => setConfirmacionAbierta(true)}
          >
            {cambiando ? 'Cambiando...' : 'Marcar terminado'}
          </button>
        </div>
      )}

      {confirmacionAbierta && (
        <div className="fabricacion__modal-fondo" role="dialog" aria-modal="true">
          <div className="fabricacion__modal">
            <h3 className="fabricacion__modal-titulo">Confirmar finalización</h3>
            <p className="fabricacion__modal-texto">
              ¿Todos los muebles de este pedido están terminados?
            </p>
            <div className="fabricacion__modal-acciones">
              <button
                type="button"
                className="fabricacion__boton-secundario"
                disabled={cambiando}
                onClick={() => setConfirmacionAbierta(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="fabricacion__boton-primario"
                disabled={cambiando}
                onClick={() => void ejecutarCambio('terminado')}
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
