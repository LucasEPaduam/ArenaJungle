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

const ICON_SVG = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const CONTACT_ICON = "grid h-11 w-11 shrink-0 place-items-center rounded-md border border-line text-fg hover:bg-surface-2";

function InstagramGlyph() {
  return (
    <svg {...ICON_SVG}>
      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      {/* desktop: colunas laterais iguais (1fr) mantêm a navegação no centro da tela */}
      <div className="wrap flex h-20 items-center gap-3 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:gap-4 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] lg:grid lg:h-28 lg:grid-cols-[1fr_auto_1fr]">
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
          <a href={SITE.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Arena Jungle"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line text-fg hover:bg-surface-2 max-[359px]:hidden lg:h-11 lg:w-11">
            <InstagramGlyph />
          </a>
          <Link href="/cadastro" className="btn btn-primary btn-sm whitespace-nowrap lg:px-4 lg:py-2.5 lg:text-sm">Matricule-se</Link>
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
        <div className="col-span-2 md:col-span-1">
          {/* w-fit: a largura do bloco é a da frase, então o logo fica centralizado sobre ela (também no desktop) */}
          <div className="mx-auto w-fit text-center md:mx-0">
            {/* o logo é display:block, então o text-center não o alcança: o flex o centraliza */}
            <div className="flex justify-center"><Logo className="h-24" /></div>
            <p className="mt-3 text-sm text-muted">{SITE.tagline}</p>
          </div>
        </div>
        <div className="col-span-2 min-w-0 md:col-span-1 break-words text-center text-xs [overflow-wrap:anywhere] md:text-left md:text-sm md:[overflow-wrap:normal]">
          <p className="eyebrow mb-3">Contato</p>
          <div className="flex justify-center gap-2 md:justify-start">
            <a href={WA()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp da Arena Jungle" className={CONTACT_ICON}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
            </a>
            <a href={SITE.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Arena Jungle" className={CONTACT_ICON}>
              <InstagramGlyph />
            </a>
            <a href={`mailto:${SITE.email}`} aria-label="E-mail da Arena Jungle" className={CONTACT_ICON}>
              <svg {...ICON_SVG}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
            </a>
          </div>
        </div>
        <div className="col-span-2 min-w-0 md:col-span-1 break-words text-center text-xs [overflow-wrap:anywhere] md:text-left md:text-sm md:[overflow-wrap:normal]">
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
