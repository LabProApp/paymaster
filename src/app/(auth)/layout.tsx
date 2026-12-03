export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-muted px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-primary-dark">PayMaster</h1>
          <p className="mt-1 text-sm text-text-muted">Indian payroll, compensation &amp; tax, done right.</p>
        </div>
        <div className="rounded-lg border border-border bg-white p-8 shadow-sm">{children}</div>
      </div>
    </div>
  );
}
