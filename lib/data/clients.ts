import { createClient } from "@/lib/supabase/server";

/**
 * Fetches a single client by id. Relies entirely on Row Level Security: if
 * the current user isn't an admin and isn't a member of this client, the
 * query returns no row (not an error) — which callers should render as a
 * "not found" state. This is what makes URL-tampering safe: there is no
 * separate authorization check to forget, because the database itself won't
 * return rows the caller isn't allowed to see.
 */
export async function getClientById(clientId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, slug, logo_url")
    .eq("id", clientId)
    .maybeSingle();

  if (error) throw error;
  return data;
}
