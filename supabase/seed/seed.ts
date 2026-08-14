/**
 * Populates 3 demo clients with realistic campaigns, ad sets, ads,
 * creatives, ~60 days of daily ad performance, leads with full attribution
 * and status-change history, appointments, and sales.
 *
 * Run with: npm run seed
 * Requires SUPABASE_SERVICE_ROLE_KEY (bypasses RLS — this is the one place
 * in the codebase besides the webhook route that's allowed to use it) and
 * NEXT_PUBLIC_SUPABASE_URL in .env.local.
 *
 * Safe to re-run: each run creates a fresh set of 3 clients (slugs get a
 * short random suffix), it does not delete or touch existing data.
 */

import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, AdPlatform, CreativeType, LeadStatus } from "../../lib/types/database.types";

// ---------------------------------------------------------------------------
// env loading (standalone script — no Next.js env loading available here)
// ---------------------------------------------------------------------------
function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnvLocal();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

// Nothing in this app ever calls this script automatically (it's not part of
// `npm run build` or `npm start`) — this guard is a second layer of safety
// against a human running `npm run seed` by hand against a production
// database. Vercel sets NODE_ENV=production at build/runtime; local dev does
// not. Override only if you really mean it.
if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PROD_SEED) {
  console.error(
    "Refusing to run: NODE_ENV=production. This script inserts synthetic demo " +
      "clients, leads, and sales — never run it against a live production database. " +
      "If you're certain this IS a throwaway/staging database, re-run with " +
      "ALLOW_PROD_SEED=1 set explicitly."
  );
  process.exit(1);
}

const supabase: SupabaseClient<Database> = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ---------------------------------------------------------------------------
// random helpers
// ---------------------------------------------------------------------------
const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const randFloat = (min: number, max: number, decimals = 2) =>
  Number((Math.random() * (max - min) + min).toFixed(decimals));
const pick = <T,>(arr: T[]): T => arr[randInt(0, arr.length - 1)]!;
const chance = (p: number) => Math.random() < p;
const addHours = (date: Date, hours: number) => new Date(date.getTime() + hours * 60 * 60 * 1000);
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const toDateOnly = (d: Date) => d.toISOString().slice(0, 10);

const FIRST_NAMES = [
  "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda", "David", "Elizabeth",
  "William", "Barbara", "Richard", "Susan", "Joseph", "Jessica", "Thomas", "Sarah", "Christopher", "Karen",
  "Daniel", "Nancy", "Matthew", "Lisa", "Anthony", "Betty", "Mark", "Margaret", "Donald", "Sandra",
  "Steven", "Ashley", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna", "Kenneth", "Michelle",
];
const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez", "Martinez",
  "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor", "Moore", "Jackson", "Martin",
  "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson",
];

function randomName() {
  return { first: pick(FIRST_NAMES), last: pick(LAST_NAMES) };
}
function randomPhone() {
  return `(${randInt(200, 989)}) ${randInt(200, 989)}-${randInt(1000, 9999)}`;
}
function randomEmail(first: string, last: string) {
  return `${first.toLowerCase()}.${last.toLowerCase()}${randInt(1, 999)}@example.com`;
}
function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// ---------------------------------------------------------------------------
// client definitions
// ---------------------------------------------------------------------------
interface ClientDef {
  name: string;
  industry: string;
  leadTarget: number;
  saleRange: [number, number];
  campaigns: { platform: AdPlatform; names: string[] }[];
}

const CLIENT_DEFS: ClientDef[] = [
  {
    name: "Bright Smile Dental",
    industry: "dental",
    leadTarget: 78,
    saleRange: [800, 4200],
    campaigns: [
      { platform: "meta", names: ["New Patient Special - Lead Gen", "Teeth Whitening Promo - Retargeting"] },
      { platform: "google", names: ["Emergency Dentist - Search", "Dental Implants - Search"] },
    ],
  },
  {
    name: "Summit Roofing Co.",
    industry: "roofing",
    leadTarget: 92,
    saleRange: [4500, 22000],
    campaigns: [
      { platform: "meta", names: ["Free Roof Inspection - Lead Gen", "Storm Damage - Retargeting"] },
      { platform: "google", names: ["Roof Replacement - Search", "Roof Repair Near Me - Search"] },
    ],
  },
  {
    name: "Ironclad Fitness Studio",
    industry: "fitness",
    leadTarget: 65,
    saleRange: [300, 1800],
    campaigns: [
      { platform: "meta", names: ["30-Day Challenge - Lead Gen", "Membership Sale - Retargeting"] },
      { platform: "google", names: ["Gym Near Me - Search", "Personal Training - Search"] },
    ],
  },
];

const AD_SET_NAMES_META = ["Lookalike 1% - Past Customers", "Interest Targeting - Broad", "Retargeting - Website Visitors"];
const AD_SET_NAMES_GOOGLE = ["Exact Match Keywords", "Phrase Match + Smart Bidding"];

const CREATIVE_TEMPLATES: { name: string; type: CreativeType }[] = [
  { name: "UGC Testimonial Video", type: "video" },
  { name: "Before & After Carousel", type: "carousel" },
  { name: "Limited-Time Offer Static", type: "image" },
  { name: "15s Explainer Video", type: "video" },
  { name: "Customer Review Graphic", type: "image" },
  { name: "Service Showcase Carousel", type: "carousel" },
];

const SOURCE_LABELS: Record<AdPlatform, string[]> = {
  meta: ["Facebook Lead Ad", "Instagram Lead Ad"],
  google: ["Google Search Ad", "Google Display Ad"],
};

// ---------------------------------------------------------------------------
// lead journey generator
// ---------------------------------------------------------------------------
interface JourneyStep {
  status: LeadStatus;
  at: Date;
}

function generateJourney(createdAt: Date): JourneyStep[] {
  const now = new Date();
  const steps: JourneyStep[] = [{ status: "new", at: createdAt }];
  let t = createdAt;

  if (chance(0.15)) {
    steps.push({ status: "lost", at: clamp(addHours(t, randInt(1, 48)), now) });
    return steps;
  }
  if (!chance(0.7)) return steps; // stays "new"

  t = addHours(t, randInt(1, 30));
  steps.push({ status: "contacted", at: clamp(t, now) });

  if (chance(0.3)) {
    steps.push({ status: "lost", at: clamp(addHours(t, randInt(24, 96)), now) });
    return steps;
  }
  if (!chance(0.48)) return steps; // stays "contacted"

  t = addHours(t, randInt(12, 96));
  steps.push({ status: "qualified", at: clamp(t, now) });

  if (chance(0.25)) {
    steps.push({ status: "lost", at: clamp(addHours(t, randInt(24, 96)), now) });
    return steps;
  }
  if (!chance(0.45)) return steps; // stays "qualified"

  t = addHours(t, randInt(12, 120));
  steps.push({ status: "appointment", at: clamp(t, now) });

  if (chance(0.2)) {
    steps.push({ status: "lost", at: clamp(addHours(t, randInt(24, 72)), now) });
    return steps;
  }
  if (!chance(0.4)) return steps; // stays "appointment" (upcoming/pending)

  t = addHours(t, randInt(24, 240));
  steps.push({ status: "closed", at: clamp(t, now) });
  return steps;
}

function clamp(date: Date, max: Date) {
  return date > max ? max : date;
}

// ---------------------------------------------------------------------------
// bulk insert helper (chunked to stay well under request size limits)
// ---------------------------------------------------------------------------
async function bulkInsert<T extends Record<string, unknown>>(table: string, rows: T[], chunkSize = 500) {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from(table as any).insert(chunk as any) as any);
    if (error) throw new Error(`Insert into ${table} failed: ${error.message}`);
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function seedClient(def: ClientDef, index: number) {
  const clientId = randomUUID();
  const slug = `${slugify(def.name)}-${randomUUID().slice(0, 6)}`;

  const { error: clientError } = await supabase
    .from("clients")
    .insert({ id: clientId, name: def.name, slug, is_demo: true });
  if (clientError) throw clientError;

  // ---- demo login user for this client ----
  const email = `client${index + 1}+${slug.slice(-6)}@example.com`;
  const password = `Demo${randInt(1000, 9999)}!${slug.slice(0, 4)}`;
  const { data: userRes, error: userError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `${def.name} Owner` },
  });
  if (userError) throw userError;
  const userId = userRes.user.id;

  // profiles row is auto-created by the on_auth_user_created trigger; give it a moment
  await new Promise((r) => setTimeout(r, 300));
  await supabase.from("client_users").insert({ id: randomUUID(), client_id: clientId, user_id: userId });

  // ---- ad accounts / campaigns / ad sets / ads / creatives ----
  const adIds: { id: string; adSetId: string; campaignId: string; platform: AdPlatform }[] = [];
  const campaignRows: Database["public"]["Tables"]["campaigns"]["Row"][] = [];
  const adAccountRows: Database["public"]["Tables"]["ad_accounts"]["Row"][] = [];
  const adSetRows: Database["public"]["Tables"]["ad_sets"]["Row"][] = [];
  const adRows: Database["public"]["Tables"]["ads"]["Row"][] = [];
  const creativeRows: Database["public"]["Tables"]["creatives"]["Row"][] = [];

  for (const platformDef of def.campaigns) {
    const adAccountId = randomUUID();
    const now = new Date().toISOString();
    adAccountRows.push({
      id: adAccountId,
      client_id: clientId,
      platform: platformDef.platform,
      external_account_id: `act_${randInt(100000000, 999999999)}`,
      account_name: `${def.name} - ${platformDef.platform === "meta" ? "Meta" : "Google"} Ads`,
      created_at: now,
    });

    for (const campaignName of platformDef.names) {
      const campaignId = randomUUID();
      campaignRows.push({
        id: campaignId,
        client_id: clientId,
        ad_account_id: adAccountId,
        external_campaign_id: `${randInt(10000000000, 99999999999)}`,
        name: campaignName,
        status: "active",
        created_at: now,
        updated_at: now,
      });

      const adSetNames = platformDef.platform === "meta" ? AD_SET_NAMES_META : AD_SET_NAMES_GOOGLE;
      const numAdSets = randInt(1, 2);
      for (let i = 0; i < numAdSets; i++) {
        const adSetId = randomUUID();
        adSetRows.push({
          id: adSetId,
          client_id: clientId,
          campaign_id: campaignId,
          external_ad_set_id: `${randInt(10000000000, 99999999999)}`,
          name: adSetNames[i % adSetNames.length]!,
          status: "active",
          created_at: now,
          updated_at: now,
        });

        const numAds = randInt(1, 2);
        for (let j = 0; j < numAds; j++) {
          const adId = randomUUID();
          const creativeId = randomUUID();
          const template = pick(CREATIVE_TEMPLATES);

          creativeRows.push({
            id: creativeId,
            client_id: clientId,
            name: `${template.name} #${creativeRows.length + 1}`,
            type: template.type,
            thumbnail_url: null,
            preview_url: null,
            external_creative_id: null,
            created_at: now,
          });

          adRows.push({
            id: adId,
            client_id: clientId,
            ad_set_id: adSetId,
            external_ad_id: `${randInt(10000000000, 99999999999)}`,
            creative_id: creativeId,
            name: `${campaignName.split(" - ")[0]} — ${template.name}`,
            status: "active",
            created_at: now,
            updated_at: now,
          });

          adIds.push({ id: adId, adSetId, campaignId, platform: platformDef.platform });
        }
      }
    }
  }

  await bulkInsert("ad_accounts", adAccountRows);
  await bulkInsert("campaigns", campaignRows);
  await bulkInsert("ad_sets", adSetRows);
  await bulkInsert("creatives", creativeRows);
  await bulkInsert("ads", adRows);

  // ---- 60 days of daily ad metrics per ad, weighted so a couple of ads are "hero" performers ----
  const adWeight = new Map(adIds.map((a) => [a.id, randInt(1, 5)]));
  const dailyMetricRows: Database["public"]["Tables"]["ad_daily_metrics"]["Row"][] = [];
  for (const ad of adIds) {
    const weight = adWeight.get(ad.id)!;
    for (let d = 59; d >= 0; d--) {
      const date = toDateOnly(daysAgo(d));
      const spend = randFloat(4, 10 + weight * 6);
      const impressions = Math.round(spend * randFloat(18, 42));
      const clicks = Math.round(impressions * randFloat(0.008, 0.03));
      const leads = Math.round(clicks * randFloat(0.03, 0.12));

      dailyMetricRows.push({
        id: randomUUID(),
        client_id: clientId,
        date,
        platform: ad.platform,
        campaign_id: ad.campaignId,
        ad_set_id: ad.adSetId,
        ad_id: ad.id,
        spend,
        impressions,
        reach: Math.round(impressions * randFloat(0.6, 0.9)),
        clicks,
        leads,
        link_clicks: null,
        frequency: null,
        ctr: null,
        cpc: null,
        cpm: null,
        created_at: new Date().toISOString(),
      });
    }
  }
  await bulkInsert("ad_daily_metrics", dailyMetricRows);

  // ---- leads with realistic attribution + backdated status journeys ----
  const leadRows: Database["public"]["Tables"]["leads"]["Row"][] = [];
  const leadJourneys: { leadId: string; journey: JourneyStep[] }[] = [];

  for (let i = 0; i < def.leadTarget; i++) {
    const ad = weightedPickAd(adIds, adWeight);
    const { first, last } = randomName();
    const createdAt = daysAgo(randInt(0, 50));
    const journey = generateJourney(createdAt);
    const finalStatus = journey[journey.length - 1]!.status;
    const leadId = randomUUID();

    const isMeta = ad.platform === "meta";
    leadRows.push({
      id: leadId,
      client_id: clientId,
      first_name: first,
      last_name: last,
      email: randomEmail(first, last),
      phone: randomPhone(),
      source: pick(SOURCE_LABELS[ad.platform]),
      status: finalStatus,
      campaign_id: ad.campaignId,
      ad_set_id: ad.adSetId,
      ad_id: ad.id,
      utm_source: isMeta ? pick(["facebook", "instagram"]) : "google",
      utm_medium: isMeta ? "paid_social" : "cpc",
      utm_campaign: null,
      utm_content: null,
      utm_term: null,
      fbclid: isMeta ? `fb.1.${Date.now()}.${randInt(100000, 999999)}` : null,
      gclid: !isMeta ? `Cj0${randomUUID().replace(/-/g, "").slice(0, 20)}` : null,
      external_contact_id: null,
      external_opportunity_id: null,
      lifecycle_source: null,
      lifecycle_source_integration_id: null,
      created_at: createdAt.toISOString(),
      updated_at: journey[journey.length - 1]!.at.toISOString(),
    });
    leadJourneys.push({ leadId, journey });
  }
  await bulkInsert("leads", leadRows);

  // the on_lead_created trigger already inserted one (today-stamped) history
  // row per lead — replace it with the real, backdated journey.
  const leadIds = leadRows.map((l) => l.id);
  for (let i = 0; i < leadIds.length; i += 200) {
    const chunk = leadIds.slice(i, i + 200);
    const { error } = await supabase.from("lead_status_history").delete().in("lead_id", chunk);
    if (error) throw error;
  }

  const historyRows: Database["public"]["Tables"]["lead_status_history"]["Row"][] = [];
  for (const { leadId, journey } of leadJourneys) {
    for (let i = 0; i < journey.length; i++) {
      historyRows.push({
        id: randomUUID(),
        client_id: clientId,
        lead_id: leadId,
        previous_status: i === 0 ? null : journey[i - 1]!.status,
        new_status: journey[i]!.status,
        changed_at: journey[i]!.at.toISOString(),
      });
    }
  }
  await bulkInsert("lead_status_history", historyRows);

  // ---- appointments for every lead that reached "appointment" or beyond ----
  const appointmentRows: Database["public"]["Tables"]["appointments"]["Row"][] = [];
  for (const { leadId, journey } of leadJourneys) {
    const apptStep = journey.find((s) => s.status === "appointment");
    if (!apptStep) continue;
    const finalStatus = journey[journey.length - 1]!.status;

    let apptStatus: Database["public"]["Tables"]["appointments"]["Row"]["status"] = "scheduled";
    if (finalStatus === "closed") apptStatus = "completed";
    else if (finalStatus === "lost") apptStatus = chance(0.5) ? "no_show" : "canceled";
    else if (apptStep.at < new Date()) apptStatus = "scheduled"; // past but no outcome yet — intentional, feeds Follow-Up alerts

    appointmentRows.push({
      id: randomUUID(),
      client_id: clientId,
      lead_id: leadId,
      scheduled_at: apptStep.at.toISOString(),
      status: apptStatus,
      external_appointment_id: null,
      lifecycle_source: null,
      lifecycle_source_integration_id: null,
      created_at: apptStep.at.toISOString(),
    });
  }
  await bulkInsert("appointments", appointmentRows);

  // ---- sales for every lead that closed ----
  const saleRows: Database["public"]["Tables"]["sales"]["Row"][] = [];
  for (const { leadId, journey } of leadJourneys) {
    const closedStep = journey.find((s) => s.status === "closed");
    if (!closedStep) continue;
    saleRows.push({
      id: randomUUID(),
      client_id: clientId,
      lead_id: leadId,
      revenue: randFloat(def.saleRange[0], def.saleRange[1], 2),
      closed_at: closedStep.at.toISOString(),
      status: "won",
      external_sale_id: null,
      external_opportunity_id: null,
      lifecycle_source: null,
      lifecycle_source_integration_id: null,
      created_at: closedStep.at.toISOString(),
    });
  }
  await bulkInsert("sales", saleRows);

  return { clientId, name: def.name, email, password, leadCount: leadRows.length };
}

function weightedPickAd(
  ads: { id: string; adSetId: string; campaignId: string; platform: AdPlatform }[],
  weights: Map<string, number>
) {
  const total = ads.reduce((sum, a) => sum + weights.get(a.id)!, 0);
  let roll = Math.random() * total;
  for (const ad of ads) {
    roll -= weights.get(ad.id)!;
    if (roll <= 0) return ad;
  }
  return ads[ads.length - 1]!;
}

async function main() {
  console.log("Seeding Kash Created Performance Hub demo data...\n");
  const results = [];
  for (let i = 0; i < CLIENT_DEFS.length; i++) {
    const def = CLIENT_DEFS[i]!;
    console.log(`→ Seeding ${def.name}...`);
    const result = await seedClient(def, i);
    results.push(result);
    console.log(`  done (${result.leadCount} leads)\n`);
  }

  console.log("Seed complete. Demo client logins:\n");
  for (const r of results) {
    console.log(`  ${r.name}`);
    console.log(`    email:    ${r.email}`);
    console.log(`    password: ${r.password}\n`);
  }
  console.log("Sign in with any of these at /login to see the CLIENT role view.");
  console.log("To view the ADMIN role, promote your own account to 'admin' in the profiles table (see README).");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
