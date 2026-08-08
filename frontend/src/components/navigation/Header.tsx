interface HeaderProps {
  titulo: string
  nombre: string
  rol: string
  menuAbierto: boolean
  onAlternarMenu: () => void
}

export function Header({ titulo, nombre, rol, menuAbierto, onAlternarMenu }: HeaderProps) {
  return (
    <header className="header">
      <button
        type="button"
        className="header__menu-boton"
        onClick={onAlternarMenu}
        aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={menuAbierto}
      >
        <span className="header__menu-linea" />
        <span className="header__menu-linea" />
        <span className="header__menu-linea" />
      </button>
      <h1 className="header__titulo">{titulo}</h1>
      <div className="header__usuario">
        <span className="header__nombre">{nombre}</span>
        <span className="header__rol">{rol}</span>
      </div>
    </header>
  )
}
