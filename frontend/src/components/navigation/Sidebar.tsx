import nombre from '../../assets/brand/nombre-mobiflow.svg'

export const SECCIONES_POR_PERFIL: Record<string, string[]> = {
  administrador: ['Inicio', 'Operaciones', 'Pedidos', 'Reportes'],
  tienda: ['Operaciones', 'Pedidos'],
  fabricador: ['Plan de fabricación', 'En fabricación'],
  chofer: ['Traslado de pedidos'],
}

interface SidebarProps {
  secciones: string[]
  seccion: string
  abierto: boolean
  onSeleccionar: (seccion: string) => void
  onCerrarSesion: () => void
}

export function Sidebar({ secciones, seccion, abierto, onSeleccionar, onCerrarSesion }: SidebarProps) {
  return (
    <aside className={`sidebar${abierto ? ' sidebar--abierto' : ''}`}>
      <div className="sidebar__marca">
        <div className="sidebar__logo-contenedor">
          <img className="sidebar__logo" src={nombre} alt="MobiFlow" />
        </div>
      </div>
      <nav className="sidebar__nav" aria-label="Menú principal">
        {secciones.map((s) => (
          <button
            key={s}
            type="button"
            className={`sidebar__item${seccion === s ? ' sidebar__item--activo' : ''}`}
            aria-current={seccion === s ? 'page' : undefined}
            onClick={() => onSeleccionar(s)}
          >
            {s}
          </button>
        ))}
      </nav>
      <div className="sidebar__footer">
        <button type="button" className="sidebar__cerrar" onClick={onCerrarSesion}>
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
