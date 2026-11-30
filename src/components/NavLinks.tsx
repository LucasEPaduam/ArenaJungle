"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export interface NavItem { href: string; label: string; badge?: number; exact?: boolean }

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const member = useSearchParams().get("aluno"); // área do responsável: mantém o aluno entre as abas
  return (
    <nav aria-label="Menu da área" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:px-3 md:pb-0 md:pt-2">
      {items.map((i) => {
        const active = i.exact ? path === i.href : path === i.href || path.startsWith(i.href + "/");
        return (
          <Link key={i.href} href={member ? `${i.href}?aluno=${encodeURIComponent(member)}` : i.href} aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${active ? "bg-brand text-brand-fg" : "text-muted hover:bg-surface-2 hover:text-fg"}`}>
            {i.label}
            {!!i.badge && <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? "bg-black/20" : "bg-[var(--overdue)] text-white"}`}>{i.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
