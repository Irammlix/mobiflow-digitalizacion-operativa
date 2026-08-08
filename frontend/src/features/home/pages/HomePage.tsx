interface HomePageProps {
  seccion: string
}

export function HomePage({ seccion }: HomePageProps) {
  return (
    <div className="home">
      <h2 className="home__titulo">{seccion}</h2>
      <p className="home__texto">Esta vista está lista para conectarse con el Backend.</p>
    </div>
  )
}
