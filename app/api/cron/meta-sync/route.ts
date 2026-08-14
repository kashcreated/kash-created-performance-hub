import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { syncMetaAccount } from "@/lib/integrations/meta/sync";

/**
 * Incremental Meta sync, triggered by Vercel Cron (see vercel.json).
 *
 * Cadence: once daily. Vercel's Hobby plan caps cron jobs at once per day —
 * this is designed around that constraint, not just a preference. Daily is
 * also genuinely sufficient for ad reporting (nobody needs hour-fresh spend
 * numbers on a client dashboard); if you're on a paid Vercel plan later and
 * want fresher data, this same route can be scheduled more often with no
 * code changes.
 *
 * Always re-covers the last 7 days on every run, not just "since last
 * sync" — Meta revises attribution/conversion data for some time after the
 * original event, so a single-day incremental sync would silently miss
 * those revisions (Phase 8's requirement). Every write is an upsert, so
 * re-covering 7 days daily is safe and cheap, not duplicative.
 *
 * Failures are isolated per client — one client's expired token doesn't
 * stop the others from syncing. There's no retry queue; a failed sync's
 * error is recorded and the next day's run naturally retries it. Building
 * real backoff/retry infrastructure isn't warranted until this has been
 * observed to actually need it.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: integrations, error } = await supabase
    .from("integrations")
    .select("id, client_id, external_account_id")
    .eq("provider", "meta")
    .eq("status", "connected");
  if (error) {
    console.error("[meta cron sync] failed to list integrations", error);
    return NextResponse.json({ error: "Failed to list integrations" }, { status: 500 });
  }

  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const results: { clientId: string; ok: boolean; message: string }[] = [];

  for (const integration of integrations ?? []) {
    if (!integration.external_account_id) continue;

    try {
      const { data: credentials } = await supabase
        .from("integration_credentials")
        .select("access_token")
        .eq("integration_id", integration.id)
        .maybeSingle();

      if (!credentials) {
        throw new Error("No stored access token");
      }

      const result = await syncMetaAccount(supabase, {
        clientId: integration.client_id,
        integrationId: integration.id,
        accessToken: credentials.access_token,
        externalAdAccountId: integration.external_account_id,
        startDate,
        endDate,
      });

      await supabase
        .from("integrations")
        .update({ last_synced_at: new Date().toISOString(), last_received_at: new Date().toISOString(), status: "connected", last_error: null })
        .eq("id", integration.id);

      results.push({ clientId: integration.client_id, ok: true, message: result.message });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error(`[meta cron sync] client ${integration.client_id} failed:`, message);
      await supabase
        .from("integrations")
        .update({ status: "error", last_received_at: new Date().toISOString(), last_error: message })
        .eq("id", integration.id);
      results.push({ clientId: integration.client_id, ok: false, message });
    }
  }

  const succeeded = results.filter((r) => r.ok).length;
  console.log(`[meta cron sync] ${succeeded}/${results.length} clients synced successfully`);

  return NextResponse.json({ synced: succeeded, total: results.length, results });
}
