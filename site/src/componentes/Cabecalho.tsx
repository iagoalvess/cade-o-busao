import { LINKS, Pilula } from './base'

const NAV = [
  { href: '#como-funciona', rotulo: 'Como funciona' },
  { href: '#instalar', rotulo: 'Instalar' },
  { href: '#perguntas', rotulo: 'Perguntas' },
]

export function Cabecalho() {
  return (
    <header className="bg-fundo/90 border-linha sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-4 py-3 sm:px-6">
        <a href="#topo" className="flex items-center gap-2.5 font-extrabold tracking-tight">
          <img src="/simbolo-96.png" alt="" width={36} height={36} className="size-9" />
          <span className="text-base sm:text-lg">
            Uai<span className="-ml-[0.09em]">,</span> cadê o busão<span className="-ml-[0.05em]">?</span>
          </span>
        </a>
        <nav aria-label="Seções" className="ml-auto hidden md:block">
          <ul className="text-suave flex gap-7 text-sm font-semibold">
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="hover:text-texto transition">
                  {item.rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Pilula href={LINKS.chromeWebStore} externo className="ml-auto md:ml-4">
          <span className="sm:hidden">Instalar</span>
          <span className="hidden sm:inline">Instalar no Chrome</span>
        </Pilula>
      </div>
    </header>
  )
}
