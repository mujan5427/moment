export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Moment</h1>
      <p className="text-slate-600">
        Infra scaffold is ready. Backend (AWA-35) and frontend (AWA-37) work
        starts here.
      </p>
      <p className="text-sm text-slate-500">
        Health check: <code className="rounded bg-slate-100 px-1 py-0.5">/api/health</code>
      </p>
    </main>
  );
}
