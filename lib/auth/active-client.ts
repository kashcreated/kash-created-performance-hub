"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser, getAccessibleClients } from "@/lib/auth/session";

const ACTIVE_CLIENT_COOKIE = "active_client_id";

/**
 * Resolves which client's data the nav / flat convenience routes should
 * point at right now.
 *
 * - Client-role users always see their own client — the cookie is ignored
 *   for them, so there's no way to trick this into pointing at another
 *   client by editing a cookie (RLS would still block the actual data, but
 *   this keeps the nav itself honest too).
 * - Admins can switch via the ClientSelector, which sets the cookie. If the
 *   cookie is missing or points at a client that no longer exists, this
 *   falls back to the first client alphabetically.
 */
export async function getActiveClient() {
  const user = await requireUser();
  const clients = await getAccessibleClients();

  if (user.role !== "admin") {
    return clients[0] ?? null;
  }

  const cookieStore = cookies();
  const activeId = cookieStore.get(ACTIVE_CLIENT_COOKIE)?.value;
  const match = clients.find((c) => c.id === activeId);
  return match ?? clients[0] ?? null;
}

/** Server Action used by <ClientSelector>. Admin-only by construction (requireAdmin). */
export async function setActiveClientAction(clientId: string) {
  const user = await requireUser();
  if (user.role !== "admin") return;

  const clients = await getAccessibleClients();
  const match = clients.find((c) => c.id === clientId);
  if (!match) return; // ignore attempts to switch to a client we can't see

  cookies().set(ACTIVE_CLIENT_COOKIE, match.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(`/clients/${match.id}`);
}

/**
 * Used by the flat convenience routes (/leads, /advertising, /creatives,
 * /follow-up) named in the spec: resolves the active client (see
 * getActiveClient above) and redirects to the canonical nested route that
 * actually renders the page.
 */
export async function redirectToActiveClientPath(pathSuffix: string): Promise<never> {
  const client = await getActiveClient();
  if (!client) redirect("/dashboard"); // renders the "no client assigned" empty state
  redirect(`/clients/${client.id}${pathSuffix}`);
}
