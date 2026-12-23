export function LinkStatusShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-canvas px-5 py-5 text-ink sm:px-10 sm:py-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-36 -top-40 size-[30rem] rounded-full border border-brand-100/80" />
        <div className="absolute -right-20 -top-24 size-[20rem] rounded-full border border-brand-100/60" />
        <div className="absolute -bottom-56 -left-40 size-[30rem] rounded-full bg-brand-50/80 blur-3xl" />
      </div>

      <div className="relative flex flex-1 items-center justify-center py-10">{children}</div>

      <footer className="relative flex items-center justify-between gap-4 text-[12px] text-ink-soft/80">
        <p>Calvin Institute of Technology</p>
        <p>cit.to</p>
      </footer>
    </main>
  );
}
