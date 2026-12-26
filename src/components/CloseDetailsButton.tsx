"use client";

/** Botão "Cancelar"/"Voltar" de um bloco de confirmação: fecha o <details> onde está, sem enviar o formulário. */
export function CloseDetailsButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" className="btn btn-ghost btn-sm max-md:min-h-11"
      onClick={(e) => { const d = e.currentTarget.closest("details"); if (d) d.open = false; }}>
      {children}
    </button>
  );
}
