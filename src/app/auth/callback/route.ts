import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Handles the Supabase OAuth (Google) redirect. Exchanges the auth code for
 * a session; account linking to an employee record happens separately in
 * the employee-invite acceptance flow, never automatically here, so a
 * Google sign-up with no matching invitation lands with no company access
 * rather than silently gaining one.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const redirectTo = searchParams.get("redirectTo") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${redirectTo}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=google_oauth_failed`);
}
