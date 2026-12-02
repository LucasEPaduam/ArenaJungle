import Link from "next/link";
import { logout } from "@/app/entrar/actions";
import { Logo } from "./Logo";
import { NavLinks, type NavItem } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";

/** Moldura das áreas logadas (admin e aluno): menu lateral no desktop, barra rolável no celular. */
export function Shell({ area, user, nav, children, demo = false }: { area: string; user: string; nav: NavItem[]; children: React.ReactNode; demo?: boolean }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:flex-col md:items-start md:gap-4 md:p-5">
          <Link href="/" aria-label="Voltar ao site"><Logo className="h-12 md:h-20" /></Link>
          <div className="flex items-center gap-2 md:hidden"><ThemeToggle /><form action={logout}><button className="btn btn-ghost btn-sm">Sair</button></form></div>
        </div>
        <p className="eyebrow hidden px-5 md:block">{area}</p>
        <NavLinks items={nav} />
        <div className="mt-auto hidden space-y-3 p-5 md:block">
          <p className="truncate text-xs text-muted" title={user}>{user}</p>
          <div className="flex items-center gap-2"><ThemeToggle /><form action={logout}><button className="btn btn-ghost btn-sm">Sair</button></form></div>
        </div>
      </aside>
      <div className="min-w-0">
        {demo && <p className="bg-brand px-4 py-1.5 text-center text-xs font-bold uppercase tracking-widest text-brand-fg">Modo demonstração · dados fictícios</p>}
        <main className="mx-auto w-full max-w-6xl p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
