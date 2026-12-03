import { requireUser } from "@/lib/auth/session";
import { signOut } from "@/app/(auth)/actions";
import { EmployeeSidebar } from "./employee-sidebar";

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen">
      <EmployeeSidebar />

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-white px-6 shadow-sm">
          <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-medium text-primary-dark">
            Employee
          </span>
          <div className="flex items-center gap-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary-dark">
              {user.fullName
                .split(" ")
                .map((p) => p[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </span>
            <span className="text-sm text-foreground">{user.fullName}</span>
            <form action={signOut}>
              <button type="submit" className="text-sm text-text-muted hover:text-danger">
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 bg-surface-muted p-6">{children}</main>
      </div>
    </div>
  );
}
