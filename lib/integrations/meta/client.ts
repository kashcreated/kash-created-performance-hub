import type {
  AdPlatformClient,
  NormalizedAdAccount,
  NormalizedCampaign,
  NormalizedAdSet,
  NormalizedAd,
  NormalizedDailyMetric,
} from "@/lib/integrations/types";

/**
 * Meta Marketing API client. Field names below were verified directly
 * against Meta's official Python SDK source (facebook-python-business-sdk's
 * AdsInsights Field class) rather than assumed — see the Phase 1 audit for
 * this connector. In particular: `inline_link_clicks` is the real field for
 * link clicks (not nested in `actions`), while lead-form completions ARE
 * only available inside the `actions` array, under a `action_type` that
 * varies by how the client's lead capture is set up — this client checks
 * the two common values and documents why there isn't a single universal one.
 *
 * API version is pinned explicitly (see API_VERSION below) — Meta
 * deprecates old versions on a roughly 2-year cycle, so this will need
 * bumping periodically; check developers.facebook.com/docs/graph-api/changelog.
 */

const API_VERSION = "v21.0";
const BASE_URL = `https://graph.facebook.com/${API_VERSION}`;

const INSIGHTS_FIELDS = [
  "spend",
  "impressions",
  "reach",
  "clicks",
  "inline_link_clicks",
  "frequency",
  "ctr",
  "cpc",
  "cpm",
  "actions",
  "campaign_id",
  "campaign_name",
  "adset_id",
  "adset_name",
  "ad_id",
  "ad_name",
  "date_start",
].join(",");

/** action_type values that represent a lead-form completion. Checked in this
 * preference order — "onsite_conversion.lead_grouped" is Meta's deduplicated
 * count where available, "lead" is the older/simpler event. Which one a
 * given ad account populates depends on how its lead objective is configured. */
const LEAD_ACTION_TYPES = ["onsite_conversion.lead_grouped", "lead"];

export interface NormalizedCreative {
  externalCreativeId: string;
  name: string;
  type: "image" | "video" | "carousel" | "other";
  thumbnailUrl: string | null;
  previewUrl: string | null;
}

export interface NormalizedAdWithCreative extends NormalizedAd {
  externalCreativeId?: string;
}

export interface MetaDailyMetric extends NormalizedDailyMetric {
  linkClicks: number | null;
  frequency: number | null;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
}

class MetaApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

export class MetaAdsClient implements AdPlatformClient {
  constructor(
    private readonly accessToken: string,
    private readonly externalAdAccountId: string
  ) {}

  private async request<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set("access_token", this.accessToken);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    const res = await fetch(url.toString(), { method: "GET" });
    const body = await res.json();
    if (!res.ok) {
      const message = body?.error?.message ?? `Meta API request failed (${res.status})`;
      throw new MetaApiError(message, res.status, body);
    }
    return body as T;
  }

  /** Follows Meta's cursor-based `paging.next` until exhausted. Caps at 20 pages as a runaway-loop safeguard. */
  private async requestAllPages<T>(path: string, params: Record<string, string>): Promise<T[]> {
    const results: T[] = [];
    let nextUrl: string | null = null;
    let page = 0;

    let body = await this.request<{ data: T[]; paging?: { next?: string } }>(path, params);
    results.push(...body.data);
    nextUrl = body.paging?.next ?? null;

    while (nextUrl && page < 20) {
      page++;
      const res = await fetch(nextUrl);
      body = await res.json();
      if (!res.ok) break;
      results.push(...body.data);
      nextUrl = body.paging?.next ?? null;
    }

    return results;
  }

  async listAdAccounts(): Promise<NormalizedAdAccount[]> {
    // A single ad account's own name — this client is scoped to one account
    // (per Phase 2: each integration row is one client's one ad account).
    const account = await this.request<{ id: string; name: string }>(`/${this.externalAdAccountId}`, {
      fields: "id,name",
    });
    return [{ externalAccountId: account.id, accountName: account.name }];
  }

  async listCampaigns(): Promise<NormalizedCampaign[]> {
    const rows = await this.requestAllPages<{ id: string; name: string; status: string }>(
      `/${this.externalAdAccountId}/campaigns`,
      { fields: "id,name,status", limit: "200" }
    );
    return rows.map((c) => ({
      externalCampaignId: c.id,
      externalAccountId: this.externalAdAccountId,
      name: c.name,
      status: mapStatus(c.status),
    }));
  }

  async listAdSets(campaignExternalId: string): Promise<NormalizedAdSet[]> {
    const rows = await this.requestAllPages<{ id: string; name: string; status: string }>(
      `/${campaignExternalId}/adsets`,
      { fields: "id,name,status", limit: "200" }
    );
    return rows.map((a) => ({
      externalAdSetId: a.id,
      externalCampaignId: campaignExternalId,
      name: a.name,
      status: mapStatus(a.status),
    }));
  }

  async listAds(adSetExternalId: string): Promise<NormalizedAdWithCreative[]> {
    const rows = await this.requestAllPages<{
      id: string;
      name: string;
      status: string;
      creative?: { id: string };
    }>(`/${adSetExternalId}/ads`, { fields: "id,name,status,creative{id}", limit: "200" });

    return rows.map((a) => ({
      externalAdId: a.id,
      externalAdSetId: adSetExternalId,
      name: a.name,
      status: mapStatus(a.status),
      externalCreativeId: a.creative?.id,
    }));
  }

  /** Fetches full creative details — separate from listAds since creative fields (thumbnail etc.) are heavier and cached independently. */
  async getCreative(externalCreativeId: string): Promise<NormalizedCreative> {
    const c = await this.request<{
      id: string;
      name: string;
      thumbnail_url?: string;
      image_url?: string;
      object_type?: string;
      video_id?: string;
      effective_object_story_id?: string;
    }>(`/${externalCreativeId}`, {
      fields: "id,name,thumbnail_url,image_url,object_type,video_id,effective_object_story_id",
    });

    return {
      externalCreativeId: c.id,
      name: c.name || "Untitled Creative",
      type: mapCreativeType(c.object_type, !!c.video_id),
      // thumbnail_url from Meta is a temporary/signed URL that expires — this
      // is a CACHE, refreshed on every sync run, not a permanent value. See
      // the connector's sync.ts for the refresh strategy.
      thumbnailUrl: c.thumbnail_url ?? c.image_url ?? null,
      previewUrl: c.effective_object_story_id
        ? `https://www.facebook.com/${c.effective_object_story_id}`
        : null,
    };
  }

  async getDailyMetrics(_accountId: string, startDate: string, endDate: string): Promise<MetaDailyMetric[]> {
    const rows = await this.requestAllPages<{
      date_start: string;
      campaign_id: string;
      adset_id?: string;
      ad_id?: string;
      spend?: string;
      impressions?: string;
      reach?: string;
      clicks?: string;
      inline_link_clicks?: string;
      frequency?: string;
      ctr?: string;
      cpc?: string;
      cpm?: string;
      actions?: { action_type: string; value: string }[];
    }>(`/${this.externalAdAccountId}/insights`, {
      level: "ad",
      time_increment: "1",
      time_range: JSON.stringify({ since: startDate, until: endDate }),
      fields: INSIGHTS_FIELDS,
      limit: "500",
    });

    return rows.map((r) => ({
      date: r.date_start,
      externalCampaignId: r.campaign_id,
      externalAdSetId: r.adset_id,
      externalAdId: r.ad_id,
      spend: numOr0(r.spend),
      impressions: numOr0(r.impressions),
      reach: numOr0(r.reach),
      clicks: numOr0(r.clicks),
      leads: extractLeadCount(r.actions),
      linkClicks: r.inline_link_clicks != null ? numOr0(r.inline_link_clicks) : null,
      frequency: r.frequency != null ? Number(r.frequency) : null,
      ctr: r.ctr != null ? Number(r.ctr) : null,
      cpc: r.cpc != null ? Number(r.cpc) : null,
      cpm: r.cpm != null ? Number(r.cpm) : null,
    }));
  }

  /** Verifies the token can actually read this ad account — used by the "Connect" flow before saving anything. */
  async verifyAccess(): Promise<{ ok: true; accountName: string } | { ok: false; message: string }> {
    try {
      const account = await this.request<{ name: string }>(`/${this.externalAdAccountId}`, { fields: "name" });
      return { ok: true, accountName: account.name };
    } catch (err) {
      const message = err instanceof MetaApiError ? err.message : "Could not connect to Meta";
      return { ok: false, message };
    }
  }
}

function numOr0(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function extractLeadCount(actions: { action_type: string; value: string }[] | undefined): number {
  if (!actions) return 0;
  for (const actionType of LEAD_ACTION_TYPES) {
    const match = actions.find((a) => a.action_type === actionType);
    if (match) return numOr0(match.value);
  }
  return 0;
}

function mapStatus(metaStatus: string): "active" | "paused" | "archived" | "removed" {
  switch (metaStatus) {
    case "ACTIVE":
      return "active";
    case "PAUSED":
      return "paused";
    case "ARCHIVED":
      return "archived";
    case "DELETED":
      return "removed";
    default:
      return "paused";
  }
}

function mapCreativeType(objectType: string | undefined, hasVideo: boolean): "image" | "video" | "carousel" | "other" {
  if (hasVideo) return "video";
  if (objectType === "VIDEO") return "video";
  if (objectType === "CAROUSEL" || objectType === "SHARE") return "carousel";
  if (objectType === "PHOTO" || objectType === "LINK") return "image";
  return "other";
}
