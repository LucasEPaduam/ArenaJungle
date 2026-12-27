import Link from "next/link";
import { CloseDetailsButton } from "@/components/CloseDetailsButton";
import { Flash, PageTitle } from "@/components/ui";
import { CLOSURE_MESSAGE_MAX } from "@/config/booking";
import { SCHEDULE } from "@/config/site";
import type { Reservation } from "@/lib/booking";
import { bookingClock } from "@/lib/bookingService";
import { previewClosure } from "@/lib/closureService";
import { closureLabel, closureNotice, dayName } from "@/lib/closures";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { billingPhone, toPayerMap } from "@/lib/rules";
import { requireAdmin } from "@/lib/session";
import { phoneKey, whatsappUrl } from "@/lib/validators";
import { editarMensagem, fechar, reabrir, salvarAntecedencia } from "./actions";
import { ClosureForm } from "./ClosureForm";

export const metadata = { title: "Fechamentos" };

type Params = { ok?: string; erro?: string; de?: string; ate?: string; modo?: string; aula?: string | string[]; msg?: string };

export default async function Fechamentos({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const sp = await searchParams;
  const title = <PageTitle title="Fechamentos" sub="Feriado, recesso ou manutenção: a aula fechada não aceita check-in." />;
  const r = repo();

  if (!(await r.closuresAvailable()))
    return (
      <>
        {title}
        <p role="status" className="card p-6 text-sm">
          Os fechamentos estão indisponíveis: a migração <code>0007_fechamentos.sql</code> ainda não foi aplicada no Supabase (ou o banco não respondeu). As demais telas continuam funcionando.
        </p>
      </>
    );

  const now = bookingClock();
  const [closures, settings, students, payers] = await Promise.all([r.listClosures(), r.getSettings(), r.listStudents(), r.listPayers()]);
  const byId = new Map(students.map((s) => [s.id, s]));
  const payerMap = toPayerMap(payers);
  const nameOf = (x: Reservation) => (x.studentId ? (byId.get(x.studentId)?.name ?? "—") : `${x.guestName} (visitante)`);
  const when = (x: Reservation) => `${dayName(x.classDate)}, ${formatBR(x.classDate).slice(0, 5)} às ${x.classTime}`;

  const aulas = sp.aula ? (Array.isArray(sp.aula) ? sp.aula : [sp.aula]) : [];
  const initial = { de: sp.de ?? "", ate: sp.ate ?? "", modo: sp.modo ?? "dia", aulas, msg: sp.msg ?? "" };
  const input = { startDate: initial.de, endDate: initial.ate || initial.de, times: initial.modo === "aulas" ? aulas : null, message: initial.msg.trim() };
  const preview = sp.de !== undefined ? await previewClosure(input) : null;

  // check-ins cancelados por cada fechamento, para avisar
  const current = closures.filter((c) => c.endDate >= now.date);
  const past = closures.filter((c) => c.endDate < now.date).reverse().slice(0, 10);
  const cancelled = new Map(await Promise.all(
    [...current, ...past].map(async (c) => [c.id, (await r.listReservations({ from: c.startDate, to: c.endDate })).filter((x) => x.closureId === c.id)] as const),
  ));

  const card = (c: (typeof closures)[number], active: boolean) => {
    const list = cancelled.get(c.id) ?? [];
    return (
      <li key={c.id} className="card space-y-3 p-4">
        <p className="break-words text-sm font-semibold">{closureLabel(c)}{!c.times && " · dia inteiro"}</p>
        <form action={editarMensagem} className="space-y-2">
          <input type="hidden" name="id" value={c.id} />
          <label className="label" htmlFor={`msg-${c.id}`}>Mensagem</label>
          <textarea id={`msg-${c.id}`} name="msg" rows={2} required maxLength={CLOSURE_MESSAGE_MAX} defaultValue={c.message} className="input" />
          <button className="btn btn-ghost btn-sm max-md:min-h-11">Salvar mensagem</button>
        </form>

        {list.length === 0 ? (
          <p className="text-xs text-muted">Nenhum check-in foi cancelado.</p>
        ) : (
          <details>
            <summary className="cursor-pointer py-2 text-sm font-semibold">Check-ins cancelados ({list.length}): avisar</summary>
            <ul>
              {list.map((x) => {
                const student = x.studentId ? byId.get(x.studentId) : undefined;
                const phone = student ? billingPhone(student, payerMap) : "";
                return (
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2">
                    <div className="min-w-0 break-words">
                      <p className="text-sm">{nameOf(x)}</p>
                      <p className="text-xs text-muted">{when(x)}{student?.payerId && " · WhatsApp do responsável"}</p>
                    </div>
                    {phoneKey(phone) ? (
                      <a href={whatsappUrl(phone, closureNotice(student!.name, x.classDate, x.classTime, c.message))} target="_blank" rel="noopener noreferrer"
                        className="btn btn-olive btn-sm max-md:min-h-11">WhatsApp</a>
                    ) : <span className="text-xs text-muted">sem WhatsApp</span>}
                  </li>
                );
              })}
            </ul>
          </details>
        )}

        {active && (
          <details>
            <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Reabrir</summary>
            <form action={reabrir} className="b-soon mt-2 max-w-sm rounded-md p-3 text-xs">
              <input type="hidden" name="id" value={c.id} /><input type="hidden" name="confirmar" value="1" />
              <p>Reabrir <strong>{closureLabel(c)}</strong>? Os check-ins cancelados não voltam, e esta lista de avisos some.</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, reabrir</button>
                <CloseDetailsButton>Cancelar</CloseDetailsButton>
              </div>
            </form>
          </details>
        )}
      </li>
    );
  };

  return (
    <>
      {title}
      <Flash ok={sp.ok} erro={sp.erro} />

      {preview && (preview.problem !== null ? (
        <p role="alert" className="b-overdue mb-4 rounded-md px-4 py-2.5 text-sm font-semibold">{preview.problem}</p>
      ) : (
        <section role="alert" className="b-soon mb-4 rounded-md p-4 text-sm">
          <h2 className="font-semibold">Confirmar fechamento: {closureLabel(input)}{!input.times && " · dia inteiro"}</h2>
          <p className="mt-1 break-words">“{input.message}”</p>
          <p className="mt-2 font-semibold">
            {preview.reservations.length === 0 ? "Nenhum check-in será cancelado."
              : `Serão cancelados ${preview.reservations.length} check-in(s), sem contar no limite:`}
          </p>
          <ul className="mt-1 max-h-64 overflow-y-auto">
            {preview.reservations.map((x) => <li key={x.id} className="break-words">{nameOf(x)} · {when(x)}</li>)}
          </ul>
          <div className="mt-3 flex flex-wrap gap-3">
            <form action={fechar}>
              <input type="hidden" name="confirmar" value="1" />
              <input type="hidden" name="de" value={input.startDate} /><input type="hidden" name="ate" value={input.endDate} />
              <input type="hidden" name="modo" value={input.times ? "aulas" : "dia"} /><input type="hidden" name="msg" value={input.message} />
              {input.times?.map((t) => <input key={t} type="hidden" name="aula" value={t} />)}
              <button className="btn btn-danger btn-sm max-md:min-h-11">Confirmar fechamento</button>
            </form>
            <Link href="/admin/fechamentos" className="btn btn-ghost btn-sm max-md:min-h-11">Cancelar</Link>
          </div>
        </section>
      ))}

      {/* a chave limpa o formulário depois de criar ou cancelar */}
      <ClosureForm key={JSON.stringify(initial)} today={now.date} times={SCHEDULE.slots.map((s) => s.time)} initial={initial} />

      <h2 className="h-display mt-8 mb-3 text-2xl">Fechamentos marcados</h2>
      {current.length === 0 ? <p className="card p-6 text-sm text-muted">Nenhum fechamento marcado.</p> : <ul className="space-y-3">{current.map((c) => card(c, true))}</ul>}
      {past.length > 0 && (
        <>
          <h2 className="h-display mt-8 mb-3 text-2xl">Anteriores</h2>
          <ul className="space-y-3">{past.map((c) => card(c, false))}</ul>
        </>
      )}

      <form action={salvarAntecedencia} className="card mt-8 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label" htmlFor="dias">Aviso antecipado ao aluno (dias)</label>
          <input id="dias" name="dias" type="number" min={0} max={60} required defaultValue={settings.closureNoticeDays} className="input !w-28" />
        </div>
        <button className="btn btn-ghost btn-sm max-md:min-h-11">Salvar</button>
        <p className="hint w-full">0 = sem aviso antecipado.</p>
      </form>
    </>
  );
}
