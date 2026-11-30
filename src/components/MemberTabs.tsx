import Link from "next/link";
import type { Student } from "@/lib/types";

/** Escolha do aluno na área do responsável (só aparece quando há mais de um). */
export function MemberTabs({ members, selected, path }: { members: Student[]; selected: string; path: string }) {
  if (members.length < 2) return null;
  return (
    <nav aria-label="Escolher aluno" className="mb-5 flex flex-wrap gap-2">
      {members.map((m) => (
        <Link key={m.id} href={`${path}?aluno=${m.id}`} aria-current={m.id === selected ? "true" : undefined}
          className={`btn btn-sm ${m.id === selected ? "btn-primary" : "btn-ghost"}`}>{m.name}</Link>
      ))}
    </nav>
  );
}
