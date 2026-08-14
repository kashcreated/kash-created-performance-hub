import { createClient } from "@/lib/supabase/server";
import type { IntegrationStatus, LeadStatus } from "@/lib/types/database.types";

/**
 * Known connector types. Adding a new one that's actually implemented is:
 * add a row here + build its lib/integrations/<provider>/ folder and
 * app/(app)/settings/[clientId]/<provider>/page.tsx — nothing about the
 * schema or this registry's shape needs to change (see 0002_integrations.sql's
 * comment on why `provider`/`category` are plain text).
 */
export const CONNECTOR_REGISTRY = [
  {
    provider: "gohighlevel",
    category: "crm",
    displayName: "GoHighLevel",
    description: "CRM — leads, pipeline stages, appointments, and won/lost outcomes.",
    implemented: true,
  },
  {
    provider: "hubspot",
    category: "crm",
    displayName: "HubSpot",
    description: "CRM connector — not yet built.",
    implemented: false,
  },
  {
    provider: "salesforce",
    category: "crm",
    displayName: "Salesforce",
    description: "CRM connector — not yet built.",
    implemented: false,
  },
  {
    provider: "meta",
    category: "advertising",
    displayName: "Meta Ads",
    description: "Ad spend, campaigns, ad sets, ads, and creative performance from Meta (Facebook/Instagram) Ads.",
    implemented: true,
  },
  {
    provider: "google_ads",
    category: "advertising",
    displayName: "Google Ads",
    description: "Ad spend and campaign performance — not yet built.",
    implemented: false,
  },
  {
    provider: "website_webhook",
    category: "lead_source",
    displayName: "Website Forms",
    description: "Inbound leads from your site's own forms — not yet built.",
    implemented: false,
  },
  {
    provider: "manual",
    category: "lifecycle",
    displayName: "Manual Tracking",
    description: "Update lead status, appointments, and revenue by hand from the Leads page.",
    implemented: true,
    alwaysEnabled: true,
  },
] as const;

export type ConnectorProvider = (typeof CONNECTOR_REGISTRY)[number]["provider"];

export interface ConnectorCardData {
  provider: string;
  category: string;
  displayName: string;
  description: string;
  implemented: boolean;
  alwaysEnabled: boolean;
  status: IntegrationStatus;
  integrationId: string | null;
}

/** Merges the static registry with whatever integrations rows this client actually has. */
export async function getConnectorsForClient(clientId: string): Promise<ConnectorCardData[]> {
  const supabase = createClient();
  const { data: integrations, error } = await supabase
    .from("integrations")
    .select("id, provider, status")
    .eq("client_id", clientId);
  if (error) throw error;

  const byProvider = new Map((integrations ?? []).map((i) => [i.provider, i]));

  return CONNECTOR_REGISTRY.map((def) => {
    const row = byProvider.get(def.provider);
    return {
      provider: def.provider,
      category: def.category,
      displayName: def.displayName,
      description: def.description,
      implemented: def.implemented,
      alwaysEnabled: "alwaysEnabled" in def ? !!def.alwaysEnabled : false,
      status: row?.status ?? "not_connected",
      integrationId: row?.id ?? null,
    };
  });
}

export interface ClientIntegrationsSummary {
  clientId: string;
  clientName: string;
  isDemo: boolean;
  connectedCount: number;
}

/** Admin-only overview: every client + how many connectors they have live. */
export async function getClientIntegrationSummaries(): Promise<ClientIntegrationsSummary[]> {
  const supabase = createClient();

  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("id, name, is_demo")
    .order("name");
  if (clientsError) throw clientsError;

  const { data: integrations, error: integrationsError } = await supabase
    .from("integrations")
    .select("client_id, status");
  if (integrationsError) throw integrationsError;

  const connectedCounts = new Map<string, number>();
  for (const i of integrations ?? []) {
    if (i.status === "connected") connectedCounts.set(i.client_id, (connectedCounts.get(i.client_id) ?? 0) + 1);
  }

  return (clients ?? []).map((c) => ({
    clientId: c.id,
    clientName: c.name,
    isDemo: c.is_demo,
    connectedCount: connectedCounts.get(c.id) ?? 0,
  }));
}

export interface IntegrationDetail {
  integrationId: string;
  clientId: string;
  clientName: string;
  provider: string;
  displayName: string;
  status: IntegrationStatus;
  externalAccountId: string | null;
  lastReceivedAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export async function getIntegrationDetail(clientId: string, provider: string): Promise<IntegrationDetail | null> {
  const supabase = createClient();

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, name")
    .eq("id", clientId)
    .maybeSingle();
  if (clientError) throw clientError;
  if (!client) return null;

  const { data: integration, error: integrationError } = await supabase
    .from("integrations")
    .select("id, status, external_account_id, last_received_at, last_synced_at, last_error")
    .eq("client_id", clientId)
    .eq("provider", provider)
    .maybeSingle();
  if (integrationError) throw integrationError;

  const registryEntry = CONNECTOR_REGISTRY.find((c) => c.provider === provider);

  return {
    integrationId: integration?.id ?? "",
    clientId: client.id,
    clientName: client.name,
    provider,
    displayName: registryEntry?.displayName ?? provider,
    status: integration?.status ?? "not_connected",
    externalAccountId: integration?.external_account_id ?? null,
    lastReceivedAt: integration?.last_received_at ?? null,
    lastSyncedAt: integration?.last_synced_at ?? null,
    lastError: integration?.last_error ?? null,
  };
}

export interface StageMapping {
  id: string;
  externalStageName: string;
  internalStatus: LeadStatus;
}

export async function getStageMappings(integrationId: string): Promise<StageMapping[]> {
  if (!integrationId) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("integration_stage_mappings")
    .select("id, external_stage_name, internal_status")
    .eq("integration_id", integrationId)
    .order("external_stage_name");
  if (error) throw error;
  return (data ?? []).map((m) => ({ id: m.id, externalStageName: m.external_stage_name, internalStatus: m.internal_status }));
}

export interface RecentWebhookEvent {
  id: string;
  eventType: string | null;
  status: string;
  error: string | null;
  receivedAt: string;
}

export async function getRecentWebhookEvents(
  provider: string,
  externalAccountId: string | null,
  matchField: string,
  limit = 20
): Promise<RecentWebhookEvent[]> {
  if (!externalAccountId) return [];
  const supabase = createClient();

  const { data, error } = await supabase
    .from("webhook_events")
    .select("id, payload, status, error, received_at")
    .eq("provider", provider)
    .contains("payload", { [matchField]: externalAccountId })
    .order("received_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    eventType: (row.payload as { event_type?: string })?.event_type ?? null,
    status: row.status,
    error: row.error,
    receivedAt: row.received_at,
  }));
}
