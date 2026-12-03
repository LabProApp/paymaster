import Link from "next/link";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Sign in</h2>
        <p className="text-sm text-text-muted">Use your company email and password.</p>
      </div>

      {params.error === "google_oauth_failed" && (
        <p className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger">
          Google sign-in failed. Please try again or use your password.
        </p>
      )}

      <LoginForm redirectTo={params.redirectTo ?? "/"} />

      <div className="flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
    </div>
  );
}
