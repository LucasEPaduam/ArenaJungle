import Link from "next/link";
import { SITE, WA } from "@/config/site";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/#modalidades", label: "Modalidades" },
  { href: "/#planos", label: "Planos" },
  { href: "/#horarios", label: "Horários" },
  { href: "/#faq", label: "Dúvidas" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      {/* desktop: colunas laterais iguais (1fr) mantêm a navegação no centro da tela */}
      <div className="wrap flex h-20 items-center gap-3 sm:gap-4 lg:grid lg:h-28 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" aria-label="Arena Jungle — início" data-splash-logo className="flex shrink-0 items-center lg:justify-self-start">
          <Logo className="h-16 lg:h-24" />
        </Link>
        <nav className="hidden items-center gap-6 lg:flex xl:gap-10" aria-label="Principal">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="h-display py-2 text-xl tracking-wide text-muted hover:text-fg xl:text-2xl">{n.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:justify-self-end">
          <ThemeToggle className="lg:h-11 lg:w-11" />
          <Link href="/entrar" className="btn btn-ghost btn-sm hidden sm:inline-flex lg:px-4 lg:py-2.5 lg:text-sm">Entrar</Link>
          <Link href="/cadastro" className="btn btn-primary btn-sm lg:px-4 lg:py-2.5 lg:text-sm">Matricule-se</Link>
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="wrap grid grid-cols-2 gap-x-4 gap-y-8 py-12 md:grid-cols-3 md:gap-10">
        <div className="col-span-2 text-center md:col-span-1 md:text-left">
          {/* o logo é display:block, então o text-center não o alcança: o flex centraliza só no celular */}
          <div className="flex justify-center md:justify-start"><Logo className="h-24" /></div>
          <p className="mx-auto mt-3 max-w-xs text-sm text-muted md:mx-0">{SITE.tagline}</p>
        </div>
        <div className="min-w-0 break-words text-center text-xs [overflow-wrap:anywhere] md:text-left md:text-sm md:[overflow-wrap:normal]">
          <p className="eyebrow mb-3">Contato</p>
          <ul className="space-y-1.5 text-muted">
            <li>{SITE.address}</li>
            <li><a className="hover:text-fg" href={WA("Olá! Gostaria de mais informações.")} target="_blank" rel="noopener noreferrer">WhatsApp: {SITE.whatsappLabel}</a></li>
            <li>{SITE.email}</li>
            <li><a className="hover:text-fg" href={SITE.instagram} target="_blank" rel="noopener noreferrer">Instagram {SITE.instagramHandle}</a></li>
          </ul>
        </div>
        <div className="min-w-0 break-words text-center text-xs [overflow-wrap:anywhere] md:text-left md:text-sm md:[overflow-wrap:normal]">
          <p className="eyebrow mb-3">Acesso</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-fg" href="/cadastro">Matrícula online</Link></li>
            <li><Link className="hover:text-fg" href="/entrar">Área do aluno</Link></li>
            <li><Link className="hover:text-fg" href="/privacidade">Privacidade e LGPD</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">
        <p>© {new Date().getFullYear()} {SITE.legalName} · CNPJ {SITE.cnpj}</p>
        <p className="mt-1">
          Desenvolvido por{" "}
          <a href="https://github.com/LucasEPaduam" target="_blank" rel="noopener noreferrer" className="hover:underline">Lucas Paduam</a>
        </p>
      </div>
    </footer>
  );
}
