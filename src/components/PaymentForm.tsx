import { registerPaymentAction } from "@/app/admin/actions";
import { formatBR } from "@/lib/dates";
import { PAYMENT_METHODS, type Student } from "@/lib/types";

/** Registrar pagamento: o histórico (Entradas), a taxa de matrícula e as correções são tratados no servidor. */
export function PaymentForm({ today, students, studentId, returnTo, compact = false }: { today: string; students?: Student[]; studentId?: string; returnTo: string; compact?: boolean }) {
  return (
    <form action={registerPaymentAction} className={`grid gap-3 ${compact ? "sm:grid-cols-[1fr_1fr_auto]" : "sm:grid-cols-[2fr_1fr_1fr_auto]"} sm:items-end`}>
      <input type="hidden" name="returnTo" value={returnTo} />
      {studentId ? <input type="hidden" name="studentId" value={studentId} /> : (
        <div>
          <label className="label" htmlFor="pay-student">Aluno</label>
          <select id="pay-student" name="studentId" className="input" required defaultValue="">
            <option value="" disabled>Selecione</option>
            {students?.filter((s) => s.entryDate).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor={`pay-date-${studentId ?? "x"}`}>Data do pagamento</label>
        <input id={`pay-date-${studentId ?? "x"}`} name="date" className="input" defaultValue={formatBR(today)} inputMode="numeric" placeholder="dd/mm/aaaa ou só o dia" required />
      </div>
      <div>
        <label className="label" htmlFor={`pay-method-${studentId ?? "x"}`}>Forma</label>
        <select id={`pay-method-${studentId ?? "x"}`} name="method" className="input" defaultValue="PIX">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
      </div>
      <button className="btn btn-primary">Registrar</button>
    </form>
  );
}
