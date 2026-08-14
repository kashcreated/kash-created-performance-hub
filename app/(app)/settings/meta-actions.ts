"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { MetaAdsClient } from "@/lib/integrations/meta/client";
import { syncMetaAccount } from "@/lib/integrations/meta/sync";

export type HistoricalRangePreset = "last_30_days" | "last_90_days" | "last_6_months" | "custom";

function resolveHistoricalRange(preset: HistoricalRangePreset, customStart?: string, customEnd?: string) {
  const end = new Date();
  const endDate = end.toISOString().slice(0, 10);
  if (preset === "custom") {
    if (!customStart || !customEnd) throw new Error("Custom range requires both a start and end date");
    return { startDate: customStart, endDate: customEnd };
  }
  const daysBack = preset === "last_30_days" ? 30 : preset === "last_90_days" ? 90 : 183; // last_6_months
  const start = new Date(end.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return { startDate: start.toISOString().slice(0, 10), endDate };
}

/**
 * Connects Meta for a client: verifies the token actually works against the
 * given ad account BEFORE saving anything, stores the token in
 * integration_credentials (service-role only, never read by the normal
 * client — see 0004_meta_ads.sql), then runs the initial historical sync
 * synchronously so the admin sees real data immediately rather than an
 * empty dashboard with a "connected" badge and nothing behind it.
 */
export async function connectMetaAccount(
  clientId: string,
  externalAdAccountId: string,
  accessToken: string,
  historicalRange: HistoricalRangePreset,
  customStart?: string,
  customEnd?: string
) {
  await requireAdmin();
  const admin = createAdminClient();

  const trimmedAccountId = externalAdAccountId.trim();
  const trimmedToken = accessToken.trim();
  if (!trimmedAccountId || !trimmedToken) throw new Error("Ad Account ID and access token are both required");

  const client = new MetaAdsClient(trimmedToken, trimmedAccountId);
  const verification = await client.verifyAccess();
  if (!verification.ok) {
    throw new Error(`Could not verify access to that ad account: ${verification.message}`);
  }

  const { data: integration, error: integrationError } = await admin
    .from("integrations")
    .upsert(
      {
        client_id: clientId,
        provider: "meta",
        category: "advertising",
        display_name: verification.accountName,
        status: "connected",
        external_account_id: trimmedAccountId,
        last_error: null,
      },
      { onConflict: "client_id,provider,external_account_id" }
    )
    .select("id")
    .single();
  if (integrationError) throw integrationError;

  const { error: credentialError } = await admin.from("integration_credentials").upsert(
    { integration_id: integration.id, access_token: trimmedToken },
    { onConflict: "integration_id" }
  );
  if (credentialError) throw credentialError;

  const { startDate, endDate } = resolveHistoricalRange(historicalRange, customStart, customEnd);

  try {
    const result = await syncMetaAccount(admin, {
      clientId,
      integrationId: integration.id,
      accessToken: trimmedToken,
      externalAdAccountId: trimmedAccountId,
      startDate,
      endDate,
    });
    await admin
      .from("integrations")
      .update({ last_synced_at: new Date().toISOString(), last_received_at: new Date().toISOString(), last_error: null })
      .eq("id", integration.id);
    revalidatePath(`/settings/${clientId}`);
    revalidatePath(`/settings/${clientId}/meta`);
    return { ok: true, message: `Connected. ${result.message}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Historical sync failed";
    await admin.from("integrations").update({ status: "error", last_error: message }).eq("id", integration.id);
    revalidatePath(`/settings/${clientId}/meta`);
    throw new Error(`Connected, but the initial sync failed: ${message}`);
  }
}

export async function disconnectMetaAccount(clientId: string) {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: integration } = await admin
    .from("integrations")
    .select("id")
    .eq("client_id", clientId)
    .eq("provider", "meta")
    .maybeSingle();

  await admin.from("integrations").update({ status: "disabled" }).eq("client_id", clientId).eq("provider", "meta");
  // Credentials are deleted outright, not just marked disabled — no reason to keep a live token around for a disabled connection.
  if (integration) {
    await admin.from("integration_credentials").delete().eq("integration_id", integration.id);
  }

  revalidatePath(`/settings/${clientId}`);
  revalidatePath(`/settings/${clientId}/meta`);
}

/** "Sync Now" — always re-covers the last 7 days regardless of when it last ran, to catch Meta's post-hoc attribution revisions (see sync.ts). */
export async function syncMetaNow(clientId: string) {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: integration, error: integrationError } = await admin
    .from("integrations")
    .select("id, external_account_id")
    .eq("client_id", clientId)
    .eq("provider", "meta")
    .maybeSingle();
  if (integrationError) throw integrationError;
  if (!integration || !integration.external_account_id) throw new Error("Meta is not connected for this client");

  const { data: credentials, error: credentialsError } = await admin
    .from("integration_credentials")
    .select("access_token")
    .eq("integration_id", integration.id)
    .maybeSingle();
  if (credentialsError) throw credentialsError;
  if (!credentials) throw new Error("No stored access token for this connection — reconnect Meta");

  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  try {
    const result = await syncMetaAccount(admin, {
      clientId,
      integrationId: integration.id,
      accessToken: credentials.access_token,
      externalAdAccountId: integration.external_account_id,
      startDate,
      endDate,
    });
    await admin
      .from("integrations")
      .update({ last_synced_at: new Date().toISOString(), last_received_at: new Date().toISOString(), status: "connected", last_error: null })
      .eq("id", integration.id);
    revalidatePath(`/settings/${clientId}/meta`);
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await admin.from("integrations").update({ status: "error", last_error: message }).eq("id", integration.id);
    revalidatePath(`/settings/${clientId}/meta`);
    throw new Error(message);
  }
}
