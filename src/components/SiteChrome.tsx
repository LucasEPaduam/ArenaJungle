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
      <div className="wrap flex h-16 items-center gap-3 sm:gap-4">
        <Link href="/" aria-label="Arena Jungle — início" className="flex shrink-0 items-center">
          <span className="sm:hidden"><Logo mark className="h-9" /></span>
          <span className="hidden sm:block"><Logo className="h-11" /></span>
        </Link>
        <nav className="ml-6 hidden items-center gap-6 lg:flex" aria-label="Principal">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="h-display text-base tracking-wide text-muted hover:text-fg">{n.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link href="/entrar" className="btn btn-ghost btn-sm hidden sm:inline-flex">Entrar</Link>
          <Link href="/cadastro" className="btn btn-primary btn-sm">Matricule-se</Link>
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="wrap grid gap-10 py-12 md:grid-cols-3">
        <div>
          <Logo className="h-24" />
          <p className="mt-3 max-w-xs text-sm text-muted">{SITE.tagline}</p>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-3">Contato</p>
          <ul className="space-y-1.5 text-muted">
            <li>{SITE.address}</li>
            <li><a className="hover:text-fg" href={WA("Olá! Gostaria de mais informações.")}>WhatsApp: {SITE.whatsappLabel}</a></li>
            <li>{SITE.email}</li>
            <li><a className="hover:text-fg" href={SITE.instagram}>Instagram {SITE.instagramHandle}</a></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-3">Acesso</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-fg" href="/cadastro">Matrícula online</Link></li>
            <li><Link className="hover:text-fg" href="/entrar">Área do aluno</Link></li>
            <li><Link className="hover:text-fg" href="/privacidade">Privacidade e LGPD</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} {SITE.legalName} · CNPJ {SITE.cnpj}
      </div>
    </footer>
  );
}
