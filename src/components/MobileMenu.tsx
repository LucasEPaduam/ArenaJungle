"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WA } from "@/config/site";

/** Menu do site público para telas < lg: botão hambúrguer + painel abaixo do cabeçalho. */
export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 1024 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="menu-site"
        aria-label={open ? "Fechar menu" : "Abrir menu"}
        className="grid h-11 w-11 place-items-center rounded-md border border-line text-fg hover:bg-surface-2">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      {open && (
        <div id="menu-site" className="absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-line bg-bg shadow-lg">
          <nav aria-label="Principal" className="wrap flex flex-col py-3">
            {items.map((n) => (
              <a key={n.href} href={n.href} onClick={close}
                className="h-display border-b border-line/60 py-3.5 text-2xl tracking-wide text-muted last:border-b-0 hover:text-fg">
                {n.label}
              </a>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2 pb-1">
              <Link href="/entrar" onClick={close} className="btn btn-ghost">Entrar</Link>
              <a href={WA()} target="_blank" rel="noopener noreferrer" onClick={close} className="btn btn-primary text-center">Aula experimental</a>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
