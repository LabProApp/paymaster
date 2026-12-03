import { createBrowserClient } from "@supabase/ssr";

// Not parameterized with Database: our hand-written types (database.types.ts)
// don't yet satisfy supabase-js's stricter generic schema shape. Regenerate
// with `supabase gen types` against a live project and re-add the generic
// once available.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
