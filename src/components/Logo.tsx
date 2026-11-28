/* eslint-disable @next/next/no-img-element */
/** Logo com troca automática por tema (versão para fundo escuro / fundo claro). */
export function Logo({ className = "h-12", mark = false }: { className?: string; mark?: boolean }) {
  if (mark) return <img src="/brand/mark.png" alt="Arena Jungle" className={`w-auto ${className}`} />;
  return (
    <>
      <img src="/brand/logo-light.png" alt="Arena Jungle — Treino, Foco, Evolução" className={`logo-light w-auto ${className}`} />
      <img src="/brand/logo-dark.png" alt="Arena Jungle — Treino, Foco, Evolução" className={`logo-dark w-auto ${className}`} />
    </>
  );
}
