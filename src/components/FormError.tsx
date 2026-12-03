export function FormError({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="mt-4 rounded-md bg-[color-mix(in_srgb,var(--overdue)_15%,transparent)] px-3 py-2 text-sm text-[var(--overdue)]">{children}</p>;
}
