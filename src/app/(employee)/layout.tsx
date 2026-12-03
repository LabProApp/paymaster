import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "@/app/(auth)/actions";

const NAV = [
  { href: "/me", label: "My Profile" },
  { href: "/me/payslips", label: "My Payslips" },
  { href: "/me/tax", label: "My Tax Summary" },
  { href: "/me/declarations", label: "Investment Declarations" },
  { href: "/me/itr-planning", label: "ITR Planning" },
];

export default async function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-white">
        <div className="border-b border-border px-5 py-4">
          <span className="text-lg font-semibold text-primary-dark">PayMaster</span>
          <p className="text-xs text-text-muted">Employee Self-Service</p>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-md px-3 py-2 text-sm font-medium text-text-muted hover:bg-surface-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-white px-6">
          <span className="text-sm font-medium text-foreground">{user.fullName}</span>
          <form action={signOut}>
            <button type="submit" className="text-sm text-text-muted hover:text-danger">
              Sign out
            </button>
          </form>
        </header>
        <main className="flex-1 bg-surface-muted p-6">{children}</main>
      </div>
    </div>
  );
}
