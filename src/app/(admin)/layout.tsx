import Link from "next/link";
import { requireAdminUser } from "@/lib/auth/session";
import { getActiveCompany } from "@/lib/auth/company-context";
import { signOut } from "@/app/(auth)/actions";
import { switchActiveCompany } from "./actions";
import { Sidebar } from "./sidebar";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminUser();
  const activeCompany = await getActiveCompany(user);

  return (
    <div className="flex min-h-screen">
      <Sidebar roleCode={activeCompany?.roleCode} />

      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-white px-6 shadow-sm">
          <div className="flex items-center gap-3">
            {user.memberships.length > 1 ? (
              <form action={switchActiveCompany} className="flex items-center gap-2">
                <select
                  name="companyId"
                  defaultValue={activeCompany?.companyId}
                  className="h-8 rounded-md border border-border bg-white px-2 text-sm"
                  onChange={(e) => e.currentTarget.form?.requestSubmit()}
                >
                  {user.memberships.map((m) => (
                    <option key={m.companyId} value={m.companyId}>
                      {m.companyName}
                    </option>
                  ))}
                </select>
              </form>
            ) : (
              <span className="text-sm font-medium text-foreground">{activeCompany?.companyName}</span>
            )}
            {activeCompany && (
              <span className="rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary-dark">
                {activeCompany.roleName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <Link href="/me" className="text-sm text-text-muted hover:text-primary">
              My self-service view
            </Link>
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
