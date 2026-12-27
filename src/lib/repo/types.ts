import type { BookRequest, BookResult, Reservation, ReservationStatus } from "../booking";
import type {
  Album, AuditEntry, Closure, Coach, Payer, Photo, PayerPrivate, Payment, Plan, PlanChangeRequest, PrivacyRequest, RegistrationLog, Settings, Student, StudentPrivate,
} from "../types";

/** Contrato de acesso a dados. Há duas implementações: memória (modo demo) e Supabase. */
export interface Repo {
  mode: "demo" | "supabase";

  listPlans(): Promise<Plan[]>;
  savePlans(plans: Plan[]): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;

  listStudents(): Promise<Student[]>;
  getStudent(id: string): Promise<Student | null>;
  /** só pelo e-mail do próprio aluno (dependentes ficam com e-mail vazio); e-mail vazio não casa com ninguém */
  findStudentByEmail(email: string): Promise<Student | null>;
  createStudent(s: Omit<Student, "id">, priv?: Omit<StudentPrivate, "studentId">): Promise<Student>;
  updateStudent(id: string, patch: Partial<Omit<Student, "id">>): Promise<void>;
  /**
   * Exclusão definitiva dos dados do aluno (LGPD): remove aluno, dados sensíveis, pagamentos, pedidos e registros do
   * cadastro, além do pagador que ficar órfão. Lança erro se o aluno ainda for o pagador de outros (ver planDeletion).
   */
  deleteStudent(id: string): Promise<void>;

  listPayers(): Promise<Payer[]>;
  /** pode haver mais de um pagador com o mesmo e-mail (ex.: troca de telefone) */
  findPayersByEmail(email: string): Promise<Payer[]>;
  createPayer(p: Omit<Payer, "id" | "createdAt">, priv?: Omit<PayerPrivate, "payerId">): Promise<Payer>;
  updatePayer(id: string, patch: Partial<Omit<Payer, "id" | "createdAt">>): Promise<void>;
  /** só para pagador sem dependentes */
  deletePayer(id: string): Promise<void>;
  getPayerPrivate(payerId: string): Promise<PayerPrivate | null>;

  getPrivate(studentId: string): Promise<StudentPrivate | null>;
  savePrivate(p: StudentPrivate): Promise<void>;

  listPayments(studentId?: string): Promise<Payment[]>;
  insertPayment(p: Omit<Payment, "id" | "createdAt">): Promise<Payment>;
  updatePayment(id: string, patch: Partial<Omit<Payment, "id" | "createdAt" | "studentId">>): Promise<void>;
  deletePayment(id: string): Promise<void>;

  listRegistrations(): Promise<RegistrationLog[]>;
  logRegistration(r: Omit<RegistrationLog, "id" | "createdAt">): Promise<void>;

  listPlanChanges(studentId?: string): Promise<PlanChangeRequest[]>;
  createPlanChange(r: Omit<PlanChangeRequest, "id" | "createdAt" | "status">): Promise<void>;
  resolvePlanChange(id: string, status: "APROVADO" | "RECUSADO"): Promise<void>;

  listPrivacyRequests(studentId?: string): Promise<PrivacyRequest[]>;
  createPrivacyRequest(r: Omit<PrivacyRequest, "id" | "createdAt" | "status">): Promise<void>;
  resolvePrivacyRequest(id: string): Promise<void>;

  /** reservas de aulas entre duas datas (inclusive), de qualquer status; `studentIds` restringe a esses alunos */
  listReservations(f: { from: string; to: string; studentIds?: string[] }): Promise<Reservation[]>;
  getReservation(id: string): Promise<Reservation | null>;
  /** ATÔMICO: confere vagas, duplicidade e limites e grava na mesma operação (nunca passa de `capacity`) */
  createReservation(r: BookRequest): Promise<BookResult>;
  /** troca o status só se o atual estiver em `from`; devolve false se outro acesso mudou antes */
  changeReservationStatus(id: string, from: ReservationStatus[], to: ReservationStatus): Promise<boolean>;
  /** confirma a presença: só em check-in "reservado" ainda sem confirmação; devolve false se não for o caso */
  confirmAttendance(id: string, by: string): Promise<boolean>;
  /** desfaz a presença: só em check-in "reservado" com presença confirmada; devolve false se não for o caso */
  undoAttendance(id: string): Promise<boolean>;

  /** a tabela de fechamentos existe (migração 0007)? */
  closuresAvailable(): Promise<boolean>;
  /** por data inicial; sem a tabela, devolve lista vazia */
  listClosures(): Promise<Closure[]>;
  createClosure(c: Omit<Closure, "id" | "createdAt">): Promise<Closure>;
  updateClosureMessage(id: string, message: string): Promise<void>;
  deleteClosure(id: string): Promise<void>;
  /** cancela por fechamento: só check-in "reservado" sem presença confirmada */
  cancelForClosure(reservationId: string, closureId: string): Promise<boolean>;

  listCoaches(): Promise<Coach[]>;
  /** e-mail já em minúsculas; vazio não casa com ninguém */
  findCoachByEmail(email: string): Promise<Coach | null>;
  createCoach(c: Pick<Coach, "name" | "email">): Promise<Coach>;
  deleteCoach(id: string): Promise<void>;

  /** as tabelas da galeria existem (migração 0008)? */
  galleryAvailable(): Promise<boolean>;
  /** sem as tabelas, devolve lista vazia; `publishedOnly` é o que as telas públicas usam */
  listAlbums(f?: { publishedOnly?: boolean }): Promise<Album[]>;
  createAlbum(a: Pick<Album, "name" | "date">): Promise<Album>;
  updateAlbum(id: string, patch: Partial<Pick<Album, "name" | "date" | "published" | "coverId">>): Promise<void>;
  /** apaga o álbum, as fotos e os arquivos */
  deleteAlbum(id: string): Promise<void>;
  /** fotos desses álbuns, na ordem de envio */
  listPhotos(albumIds: string[]): Promise<Photo[]>;
  /** grava os dois arquivos, com nomes aleatórios, e a foto */
  addPhoto(albumId: string, files: { photo: Uint8Array; thumb: Uint8Array; photoType: string; thumbType: string }): Promise<Photo>;
  /** apaga a foto e os arquivos */
  deletePhoto(id: string): Promise<void>;

  addAudit(a: Omit<AuditEntry, "id" | "at">): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
}
