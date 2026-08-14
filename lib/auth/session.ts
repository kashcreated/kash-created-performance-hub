import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database.types";

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
}

/**
 * Fetches the signed-in user's profile (role, name) for use in Server
 * Components. Returns null if nobody is signed in — callers that require
 * auth should use requireUser() instead so the redirect is handled for them.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
  };
}

/** Redirects to /login if nobody is signed in. Use at the top of protected pages/layouts. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Redirects non-admins to /dashboard. Use at the top of admin-only pages. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

/**
 * Returns the list of client accounts the current user can access — every
 * client for an admin, or only their assigned client(s) for a client user.
 * RLS enforces this same rule at the database level; this is just the
 * query the UI uses to build the client selector / redirect target.
 */
export async function getAccessibleClients() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, slug, logo_url, is_demo")
    .order("name");

  if (error) throw error;
  return data;
}
