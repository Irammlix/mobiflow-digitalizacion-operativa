import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Sidebar, SECCIONES_POR_PERFIL } from '../components/navigation/Sidebar'
import { Header } from '../components/navigation/Header'
import { HomePage } from '../features/home/pages/HomePage'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { OperationsPage } from '../features/operations/pages/OperationsPage'
import { PedidosPage } from '../features/operations/pedidos/pages/PedidosPage'
import { ReportesPage } from '../features/operations/reportes/pages/ReportesPage'
import { PlanFabricacionPage } from '../features/operations/fabricacion/pages/PlanFabricacionPage'
import { EnFabricacionPage } from '../features/operations/fabricacion/pages/EnFabricacionPage'
import { TrasladoPedidosPage } from '../features/operations/traslado/pages/TrasladoPedidosPage'
import { OperacionesTiendaPage } from '../features/operations/tienda/pages/OperacionesTiendaPage'
import { PedidosTiendaPage } from '../features/operations/tienda/pages/PedidosTiendaPage'
import { guardarSeccion, leerNavegacion } from '../lib/navigationState'
import './AppLayout.css'

const NOMBRE_PERFIL: Record<string, string> = {
  tienda: 'Tienda',
  administrador: 'Administrador',
  fabricador: 'Fabricador',
  chofer: 'Chofer',
}

interface AppLayoutProps {
  tipoAcceso: string
  nombreCompleto: string
  token: string
  onCerrarSesion: () => void
}

export function AppLayout({ tipoAcceso, nombreCompleto, token, onCerrarSesion }: AppLayoutProps) {
  const secciones = SECCIONES_POR_PERFIL[tipoAcceso] ?? ['Inicio']
  const [seccion, setSeccion] = useState(() => {
    const estado = leerNavegacion()
    return estado !== null && secciones.includes(estado.seccion)
      ? estado.seccion
      : secciones[0]
  })
  const [menuAbierto, setMenuAbierto] = useState(false)
  // Cambia en cada clic del sidebar para reiniciar la vista interna de la sección.
  const [navKey, setNavKey] = useState(0)

  useEffect(() => {
    if (!menuAbierto) return

    const cerrar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAbierto(false)
    }

    window.addEventListener('keydown', cerrar)
    return () => window.removeEventListener('keydown', cerrar)
  }, [menuAbierto])

  const rol = tipoAcceso === 'tienda' ? 'Acceso comercial' : (NOMBRE_PERFIL[tipoAcceso] ?? tipoAcceso)

  const onSeleccionar = (s: string) => {
    // Al pulsar una sección siempre se vuelve a su página principal: se limpia
    // la vista interna guardada y se reinicia el componente con una nueva key.
    guardarSeccion(s)
    setSeccion(s)
    setMenuAbierto(false)
    setNavKey((k) => k + 1)
  }

  let contenido: ReactNode
  if (tipoAcceso === 'administrador' && seccion === 'Inicio') {
    contenido = <DashboardPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'administrador' && seccion === 'Operaciones') {
    contenido = (
      <OperationsPage
        key={navKey}
        tipoAcceso={tipoAcceso}
        nombreCompleto={nombreCompleto}
        token={token}
        onCerrarSesion={onCerrarSesion}
      />
    )
  } else if (tipoAcceso === 'administrador' && seccion === 'Pedidos') {
    contenido = <PedidosPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'administrador' && seccion === 'Reportes') {
    contenido = <ReportesPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'fabricador' && seccion === 'Plan de fabricación') {
    contenido = <PlanFabricacionPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'fabricador' && seccion === 'En fabricación') {
    contenido = <EnFabricacionPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'chofer' && seccion === 'Traslado de pedidos') {
    contenido = <TrasladoPedidosPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else if (tipoAcceso === 'tienda' && seccion === 'Operaciones') {
    contenido = (
      <OperacionesTiendaPage
        key={navKey}
        tipoAcceso={tipoAcceso}
        nombreCompleto={nombreCompleto}
        token={token}
        onCerrarSesion={onCerrarSesion}
      />
    )
  } else if (tipoAcceso === 'tienda' && seccion === 'Pedidos') {
    contenido = <PedidosTiendaPage key={navKey} token={token} onCerrarSesion={onCerrarSesion} />
  } else {
    contenido = <HomePage key={navKey} seccion={seccion} />
  }

  return (
    <div className="app-layout">
      <Sidebar
        secciones={secciones}
        seccion={seccion}
        abierto={menuAbierto}
        onSeleccionar={onSeleccionar}
        onCerrarSesion={onCerrarSesion}
      />
      {menuAbierto && (
        <button
          type="button"
          className="app-layout__fondo"
          aria-label="Cerrar menú"
          onClick={() => setMenuAbierto(false)}
        />
      )}
      <div className="app-layout__main">
        <Header
          titulo={seccion}
          nombre={nombreCompleto}
          rol={rol}
          menuAbierto={menuAbierto}
          onAlternarMenu={() => setMenuAbierto((v) => !v)}
        />
        <main className="app-layout__contenido">{contenido}</main>
      </div>
    </div>
  )
}
