import "@fontsource/gochi-hand/400.css";

/** Folha pontuda com nervura, desenhada a partir do cabo (0,0) para a direita. */
const Leaf = ({ transform, shade }: { transform: string; shade: string }) => (
  <g transform={transform}>
    <path d="M0 0C14-20 44-22 66-4 46 16 18 16 0 0Z" fill={shade} />
    <path d="M2 0C22-3 42-4 62-4" fill="none" stroke="var(--lousa-bg)" strokeWidth="1.6" strokeLinecap="round" />
  </g>
);

const Leaves = ({ className }: { className: string }) => (
  <svg viewBox="0 0 90 80" className={`lousa-leaves ${className}`} aria-hidden="true" focusable="false">
    <Leaf transform="translate(4 8) rotate(12)" shade="var(--lousa-leaf)" />
    <Leaf transform="translate(4 8) rotate(52) scale(0.85)" shade="var(--olive)" />
    <Leaf transform="translate(4 8) rotate(88) scale(0.65)" shade="var(--lousa-leaf)" />
  </svg>
);

/** Dois olhos espiando no escuro. */
const Eyes = () => (
  <svg viewBox="0 0 96 28" className="lousa-eyes" aria-hidden="true" focusable="false">
    {[0, 56].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <path d="M2 16C10 4 28 4 38 12 30 24 12 26 2 16Z" fill="var(--brand)" />
        <ellipse cx="20" cy="15" rx="2.6" ry="8" fill="var(--lousa-bg)" />
        <circle cx="24" cy="11" r="1.6" fill="var(--sand)" />
      </g>
    ))}
  </svg>
);

/** Lousa da selva: moldura de bambu, fundo verde-mata e letra de giz. Igual nos temas claro e escuro. */
export function Lousa({ title, children, small = false, role = "status" }: { title: string; children?: React.ReactNode; small?: boolean; role?: "status" | "note" }) {
  return (
    <div role={role} className={`lousa ${small ? "lousa-small" : ""}`}>
      <div className="lousa-board">
        <Leaves className="lousa-tl" />
        {!small && <Leaves className="lousa-br" />}
        <p className="lousa-title">{title}</p>
        {children}
        {!small && <Eyes />}
      </div>
    </div>
  );
}
