import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { weekRange, type BookFailure, type Reservation } from "../booking";
import { DEFAULT_SETTINGS } from "../defaults";
import { planDeletion } from "../rules";
import type { Album, Photo, Payer, PayerPrivate, Payment, Plan, PlanChangeRequest, PrivacyRequest, RegistrationLog, AuditEntry, Closure, Coach, Settings, Student, StudentPrivate } from "../types";
import { fetchAll } from "./paginate";
import type { Repo } from "./types";

/**
 * Acesso a dados via Supabase usando a chave service_role, SOMENTE no servidor.
 * Toda autorização (admin x aluno) é feita nas rotas/ações antes de chamar o repositório;
 * o RLS fica ligado sem políticas, então chaves públicas (anon) não leem nada.
 */
let client: SupabaseClient | null = null;
const db = () =>
  (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }));

const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
const toRow = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [snake(k), v]));
const fromRow = <T,>(r: Record<string, unknown>): T => Object.fromEntries(Object.entries(r).map(([k, v]) => [camel(k), v])) as T;
const rows = <T,>(data: unknown): T[] => ((data ?? []) as Record<string, unknown>[]).map((r) => fromRow<T>(r));

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data;
}

/** Busca por e-mail sem diferenciar maiúsculas e sem deixar `_`, `%` ou `*` funcionarem como curinga. */
async function byEmail(table: "students" | "payers", email: string) {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return [];
  // `*` é apelido de `%` no PostgREST; vira `_` e a igualdade exata abaixo descarta o que sobrar
  const pattern = wanted.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_");
  const data = check(await db().from(table).select("*").ilike("email", pattern).limit(50)) as Record<string, unknown>[] | null;
  return (data ?? []).filter((r) => String(r.email).toLowerCase() === wanted);
}

/* ---------- galeria (migração 0008) ---------- */

const bucket = () => db().storage.from("galeria");
const missingTable = (error: { code?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "");
async function removeFiles(paths: string[]) {
  if (paths.length) check(await bucket().remove(paths));
}
const toAlbum = (r: Record<string, unknown>): Album => ({
  id: String(r.id), name: String(r.name), date: String(r.event_date), published: r.published === true,
  coverId: (r.cover_id as string | null) ?? null, createdAt: String(r.created_at),
});
type PhotoRow = { id: string; album_id: string; path: string; thumb_path: string; created_at: string };
const toPhoto = (r: PhotoRow): Photo => ({
  id: r.id, albumId: r.album_id, createdAt: r.created_at,
  url: bucket().getPublicUrl(r.path).data.publicUrl, thumbUrl: bucket().getPublicUrl(r.thumb_path).data.publicUrl,
});

export const supabaseRepo: Repo = {
  mode: "supabase",

  async listPlans() { return rows<Plan>(check(await db().from("plans").select("*").order("sort_order"))).map((p) => ({ ...p, monthlyValue: Number(p.monthlyValue) })); },
  async savePlans(plans) { check(await db().from("plans").upsert(plans.map(toRow))); },
  async getSettings() {
    const data = check(await db().from("settings").select("data").eq("id", 1).maybeSingle());
    const saved = (data?.data ?? {}) as Partial<Settings>;
    return {
      ...DEFAULT_SETTINGS, ...saved,
      messages: { ...DEFAULT_SETTINGS.messages, ...(saved.messages ?? {}) },
      paymentFees: { ...DEFAULT_SETTINGS.paymentFees, ...(saved.paymentFees ?? {}) },
    };
  },
  async saveSettings(s) { check(await db().from("settings").upsert({ id: 1, data: s })); },

  async listStudents() { return rows<Student>(check(await db().from("students").select("*").order("registered_at", { nullsFirst: true }))); },
  async getStudent(id) {
    const r = check(await db().from("students").select("*").eq("id", id).maybeSingle());
    return r ? fromRow<Student>(r) : null;
  },
  async findStudentByEmail(email) {
    const [r] = await byEmail("students", email);
    return r ? fromRow<Student>(r) : null;
  },
  async createStudent(s, priv) {
    const created = fromRow<Student>(check(await db().from("students").insert(toRow(s)).select().single())!);
    if (priv) {
      const res = await db().from("student_private").insert(toRow({ ...priv, studentId: created.id }));
      if (res.error) {
        await db().from("students").delete().eq("id", created.id);
        check(res);
      }
    }
    return created;
  },
  async updateStudent(id, patch) { check(await db().from("students").update(toRow(patch)).eq("id", id)); },
  async deleteStudent(id) {
    const [students, payers] = await Promise.all([this.listStudents(), this.listPayers()]);
    const plan = planDeletion(id, students, payers);
    if (plan.blocked) throw new Error(plan.blocked);
    // student_private, payments, pedidos e registrations caem por ON DELETE CASCADE (migração 0003).
    check(await db().from("students").delete().eq("id", id));
    for (const payerId of plan.orphanPayerIds) await this.deletePayer(payerId);
  },

  async listPayers() { return rows<Payer>(check(await db().from("payers").select("*").order("name"))); },
  async findPayersByEmail(email) { return (await byEmail("payers", email)).map((r) => fromRow<Payer>(r)); },
  async createPayer(p, priv) {
    const created = fromRow<Payer>(check(await db().from("payers").insert(toRow(p)).select().single())!);
    if (priv) {
      const res = await db().from("payer_private").insert(toRow({ ...priv, payerId: created.id }));
      if (res.error) {
        await db().from("payers").delete().eq("id", created.id);
        check(res);
      }
    }
    return created;
  },
  async updatePayer(id, patch) { check(await db().from("payers").update(toRow(patch)).eq("id", id)); },
  async deletePayer(id) { check(await db().from("payers").delete().eq("id", id)); }, // payer_private cai em cascata
  async getPayerPrivate(payerId) {
    const r = check(await db().from("payer_private").select("*").eq("payer_id", payerId).maybeSingle());
    return r ? fromRow<PayerPrivate>(r) : null;
  },

  async getPrivate(id) {
    const r = check(await db().from("student_private").select("*").eq("student_id", id).maybeSingle());
    return r ? fromRow<StudentPrivate>(r) : null;
  },
  async savePrivate(p) { check(await db().from("student_private").upsert(toRow(p))); },

  async listPayments(studentId) {
    // em páginas, como as reservas: o "id" no fim deixa a ordem estável entre elas
    return fetchAll(async (first, last) => {
      let q = db().from("payments").select("*").order("date").order("id");
      if (studentId) q = q.eq("student_id", studentId);
      return rows<Payment>(check(await q.range(first, last))).map((p) => ({ ...p, planValue: Number(p.planValue), enrollmentFee: Number(p.enrollmentFee), total: Number(p.total) }));
    });
  },
  async insertPayment(p) {
    const r = fromRow<Payment>(check(await db().from("payments").insert(toRow(p)).select().single())!);
    return { ...r, planValue: Number(r.planValue), enrollmentFee: Number(r.enrollmentFee), total: Number(r.total) };
  },
  async updatePayment(id, patch) { check(await db().from("payments").update(toRow(patch)).eq("id", id)); },
  async deletePayment(id) { check(await db().from("payments").delete().eq("id", id)); },

  async listRegistrations() { return rows<RegistrationLog>(check(await db().from("registrations").select("*").order("created_at", { ascending: false }).limit(300))); },
  async logRegistration(r) { check(await db().from("registrations").insert(toRow(r))); },

  async listPlanChanges(studentId) {
    let q = db().from("plan_change_requests").select("*").order("created_at", { ascending: false });
    if (studentId) q = q.eq("student_id", studentId);
    return rows<PlanChangeRequest>(check(await q));
  },
  async createPlanChange(r) { check(await db().from("plan_change_requests").insert(toRow(r))); },
  async resolvePlanChange(id, status) { check(await db().from("plan_change_requests").update({ status }).eq("id", id)); },

  async listPrivacyRequests(studentId) {
    let q = db().from("privacy_requests").select("*").order("created_at", { ascending: false });
    if (studentId) q = q.eq("student_id", studentId);
    return rows<PrivacyRequest>(check(await q));
  },
  async createPrivacyRequest(r) { check(await db().from("privacy_requests").insert(toRow(r))); },
  async resolvePrivacyRequest(id) { check(await db().from("privacy_requests").update({ status: "ATENDIDO" }).eq("id", id)); },

  async listReservations({ from, to, studentIds }) {
    if (studentIds && !studentIds.length) return [];
    // em páginas: uma resposta só traz no máximo 1.000 linhas. O "id" no fim deixa a ordem estável entre elas.
    return fetchAll(async (first, last) => {
      let q = db().from("reservations").select("*").gte("class_date", from).lte("class_date", to).order("class_date").order("class_time").order("created_at").order("id");
      if (studentIds) q = q.in("student_id", studentIds);
      return rows<Reservation>(check(await q.range(first, last)));
    });
  },
  async getReservation(id) {
    const r = check(await db().from("reservations").select("*").eq("id", id).maybeSingle());
    return r ? fromRow<Reservation>(r) : null;
  },
  async createReservation(r) {
    // a função book_class trava a aula e o aluno e confere tudo dentro da mesma transação (migração 0004)
    const week = weekRange(r.classDate);
    const out = check(await db().rpc("book_class", {
      p_student: r.studentId, p_guest: r.guestName, p_date: r.classDate, p_time: r.classTime, p_modality: r.modality, p_origin: r.origin,
      p_capacity: r.capacity, p_daily_limit: r.dailyLimit, p_weekly_limit: r.weeklyLimit, p_week_start: week.start, p_week_end: week.end, p_weekly_exempt: r.weeklyExempt,
    })) as { ok: boolean; id?: string; code?: BookFailure };
    if (!out.ok) return { ok: false, code: out.code! };
    return { ok: true, reservation: (await this.getReservation(out.id!))! };
  },
  async changeReservationStatus(id, from, to) {
    // qualquer mudança de status limpa a presença confirmada (colunas da migração 0005)
    const data = check(await db().from("reservations").update({ status: to, attended_at: null, attended_by: null, updated_at: new Date().toISOString() }).eq("id", id).in("status", from).select("id"));
    return (data?.length ?? 0) > 0;
  },
  async confirmAttendance(id, by) {
    const at = new Date().toISOString();
    const data = check(await db().from("reservations").update({ attended_at: at, attended_by: by, updated_at: at }).eq("id", id).eq("status", "reservado").is("attended_at", null).select("id"));
    return (data?.length ?? 0) > 0;
  },
  async undoAttendance(id) {
    const data = check(await db().from("reservations").update({ attended_at: null, attended_by: null, updated_at: new Date().toISOString() }).eq("id", id).eq("status", "reservado").not("attended_at", "is", null).select("id"));
    return (data?.length ?? 0) > 0;
  },

  async closuresAvailable() {
    return !(await db().from("closures").select("id").limit(1)).error;
  },
  async listClosures() {
    const res = await db().from("closures").select("*").order("start_date");
    // só a falta da tabela (migração 0007 não aplicada) vira lista vazia; outro erro não libera aula fechada
    if (res.error && ["42P01", "PGRST205"].includes(res.error.code)) return [];
    return rows<Closure>(check(res));
  },
  async createClosure(c) { return fromRow<Closure>(check(await db().from("closures").insert(toRow(c)).select().single())!); },
  async updateClosureMessage(id, message) { check(await db().from("closures").update({ message }).eq("id", id)); },
  async deleteClosure(id) { check(await db().from("closures").delete().eq("id", id)); },
  async cancelForClosure(reservationId, closureId) {
    const data = check(await db().from("reservations").update({ status: "cancelado", closure_id: closureId, updated_at: new Date().toISOString() }).eq("id", reservationId).eq("status", "reservado").is("attended_at", null).select("id"));
    return (data?.length ?? 0) > 0;
  },

  async listCoaches() { return rows<Coach>(check(await db().from("coaches").select("*").order("name"))); },
  async findCoachByEmail(email) {
    const wanted = email.trim().toLowerCase();
    if (!wanted) return null;
    // a tabela só aceita e-mail em minúsculas (migração 0006): basta a igualdade
    const r = check(await db().from("coaches").select("*").eq("email", wanted).maybeSingle());
    return r ? fromRow<Coach>(r) : null;
  },
  async createCoach(c) {
    return fromRow<Coach>(check(await db().from("coaches").insert(toRow({ ...c, email: c.email.toLowerCase() })).select().single())!);
  },
  async deleteCoach(id) { check(await db().from("coaches").delete().eq("id", id)); },

  async galleryAvailable() {
    const [albums, photos] = await Promise.all([db().from("albums").select("id").limit(1), db().from("photos").select("id").limit(1)]);
    return !albums.error && !photos.error;
  },
  async listAlbums({ publishedOnly } = {}) {
    let q = db().from("albums").select("*").order("event_date", { ascending: false }).order("created_at", { ascending: false });
    if (publishedOnly) q = q.eq("published", true);
    const res = await q;
    if (res.error && missingTable(res.error)) return [];
    return ((check(res) ?? []) as Record<string, unknown>[]).map(toAlbum);
  },
  async createAlbum(a) { return toAlbum(check(await db().from("albums").insert({ name: a.name, event_date: a.date }).select().single())!); },
  // a coluna da data é event_date
  async updateAlbum(id, { date, ...patch }) { check(await db().from("albums").update(toRow({ ...patch, eventDate: date })).eq("id", id)); },
  async deleteAlbum(id) {
    // primeiro os arquivos: se falhar, o álbum continua na tela e dá para tentar de novo
    const files = check(await db().from("photos").select("path, thumb_path").eq("album_id", id)) as { path: string; thumb_path: string }[];
    await removeFiles(files.flatMap((f) => [f.path, f.thumb_path]));
    check(await db().from("albums").delete().eq("id", id)); // as fotos caem em cascata
  },
  async listPhotos(albumIds) {
    if (!albumIds.length) return [];
    return fetchAll(async (first, last) => {
      const res = await db().from("photos").select("*").in("album_id", albumIds).order("created_at").order("id").range(first, last);
      if (res.error && missingTable(res.error)) return [];
      return ((check(res) ?? []) as PhotoRow[]).map(toPhoto);
    });
  },
  async addPhoto(albumId, files) {
    const name = `${albumId}/${crypto.randomUUID()}`;
    const ext = (type: string) => (type === "image/webp" ? "webp" : "jpg");
    const path = `${name}.${ext(files.photoType)}`;
    const thumbPath = `${name}-m.${ext(files.thumbType)}`;
    try {
      for (const [to, bytes, contentType] of [[path, files.photo, files.photoType], [thumbPath, files.thumb, files.thumbType]] as const) {
        check(await bucket().upload(to, bytes, { contentType, cacheControl: "3600", upsert: false }));
      }
      return toPhoto(check(await db().from("photos").insert({ album_id: albumId, path, thumb_path: thumbPath }).select().single()) as PhotoRow);
    } catch (e) {
      await bucket().remove([path, thumbPath]); // não deixa arquivo sem registro
      throw e;
    }
  },
  async deletePhoto(id) {
    const row = check(await db().from("photos").select("path, thumb_path").eq("id", id).maybeSingle()) as { path: string; thumb_path: string } | null;
    if (!row) return;
    await removeFiles([row.path, row.thumb_path]);
    check(await db().from("photos").delete().eq("id", id));
  },

  async addAudit(a) { check(await db().from("audit_log").insert(toRow(a))); },
  async listAudit(limit = 200) { return rows<AuditEntry>(check(await db().from("audit_log").select("*").order("at", { ascending: false }).limit(limit))); },
};
