import type {
  AuditEntry, Payment, Plan, PlanChangeRequest, PrivacyRequest, RegistrationLog, Settings, Student, StudentPrivate,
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
  findStudentByEmail(email: string): Promise<Student | null>;
  createStudent(s: Omit<Student, "id">, priv?: Omit<StudentPrivate, "studentId">): Promise<Student>;
  updateStudent(id: string, patch: Partial<Omit<Student, "id">>): Promise<void>;
  /** Exclusão definitiva dos dados do aluno (LGPD): remove aluno, dados sensíveis, pagamentos, pedidos e registros do cadastro. */
  deleteStudent(id: string): Promise<void>;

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

  addAudit(a: Omit<AuditEntry, "id" | "at">): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
}
