import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Not parameterized with Database: see src/lib/supabase/client.ts for why.

/**
 * Server-side Supabase client bound to the request's cookies. RLS enforces
 * row-level access; this client never uses the service role key.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component where cookies are read-only;
            // middleware below refreshes the session instead.
          }
        },
      },
    },
  );
}

/**
 * Service-role client for trusted server-only operations (invitations,
 * background jobs). Never import this from client components or expose the
 * key to the browser.
 */
export function createServiceRoleClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { cookies: { getAll: () => [], setAll: () => {} } },
  );
}
