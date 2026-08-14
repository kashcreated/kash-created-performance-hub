import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/types/database.types";

/**
 * Server-side Supabase client for Server Components, Server Actions, and
 * Route Handlers. Runs as the logged-in user (via their session cookie), so
 * every query is still subject to Row Level Security — this is NOT an
 * elevated-privilege client.
 */
export function createClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // setAll is called from a Server Component in some render paths,
            // where cookie writes are a no-op — safe to ignore because the
            // auth middleware refreshes the session on every request anyway.
          }
        },
      },
    }
  );
}

/**
 * Admin/service-role client. Bypasses Row Level Security entirely.
 *
 * SERVER-ONLY. Never import this file from a Client Component or anything
 * bundled for the browser. Reserved for: the demo seed script, and the
 * GoHighLevel webhook route (which authenticates the caller itself, via
 * signature verification, since it has no user session to rely on).
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient() must never be called from the browser.");
  }

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll: () => [],
        setAll: () => {},
      },
    }
  );
}
