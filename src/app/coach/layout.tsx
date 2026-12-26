import { Shell } from "@/components/Shell";
import { isSupabaseConfigured } from "@/lib/repo";
import { requireCoach } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Área do coach", template: "%s · Coach" }, robots: { index: false, follow: false } };

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const me = await requireCoach();
  return (
    <Shell area="Área do coach" user={me.name} demo={!isSupabaseConfigured()} nav={[{ href: "/coach", label: "Aulas", exact: true }]}>
      {children}
    </Shell>
  );
}
