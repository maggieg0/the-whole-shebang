export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-fuchsia-50 via-stone-50 to-violet-50 p-4">
      <div className="card w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/96" alt="" width={44} height={44} className="rounded-xl" />
          <div>
            <h1 className="text-lg font-semibold">{title}</h1>
            <p className="text-sm text-stone-500">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
