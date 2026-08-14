/**
 * Hand-authored to match supabase/migrations/0001_init.sql and
 * 0002_integrations.sql.
 *
 * Once the project is linked to a real Supabase project, regenerate this file
 * from the live schema instead of editing it by hand:
 *   npx supabase gen types typescript --project-id <your-project-ref> > lib/types/database.types.ts
 *
 * `Relationships: []` on every table/view is required by @supabase/postgrest-js's
 * GenericTable/GenericView constraint (used for typing embedded/nested
 * `.select("foo(bar)")` joins) — an empty array is fine since this
 * hand-authored file doesn't encode foreign-key relationships; the real
 * generated file will fill these in once the project is linked.
 */

export type UserRole = "admin" | "client";
export type AdPlatform = "meta" | "google";
export type EntityStatus = "active" | "paused" | "archived" | "removed";
export type CreativeType = "image" | "video" | "carousel" | "other";
export type LeadStatus = "new" | "contacted" | "qualified" | "appointment" | "closed" | "lost";
export type AppointmentStatus = "scheduled" | "completed" | "no_show" | "canceled" | "rescheduled";
export type SaleStatus = "pending" | "won" | "refunded" | "lost";
export type IntegrationStatus = "not_connected" | "connected" | "error" | "disabled";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: UserRole;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & { id: string; email: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          is_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["clients"]["Row"]> & { name: string; slug: string };
        Update: Partial<Database["public"]["Tables"]["clients"]["Row"]>;
        Relationships: [];
      };
      client_users: {
        Row: { id: string; client_id: string; user_id: string; created_at: string };
        Insert: Partial<Database["public"]["Tables"]["client_users"]["Row"]> & {
          client_id: string;
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["client_users"]["Row"]>;
        Relationships: [];
      };
      ad_accounts: {
        Row: {
          id: string;
          client_id: string;
          platform: AdPlatform;
          external_account_id: string;
          account_name: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["ad_accounts"]["Row"]> & {
          client_id: string;
          platform: AdPlatform;
          external_account_id: string;
          account_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["ad_accounts"]["Row"]>;
        Relationships: [];
      };
      campaigns: {
        Row: {
          id: string;
          client_id: string;
          ad_account_id: string;
          external_campaign_id: string;
          name: string;
          status: EntityStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["campaigns"]["Row"]> & {
          client_id: string;
          ad_account_id: string;
          external_campaign_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["campaigns"]["Row"]>;
        Relationships: [];
      };
      ad_sets: {
        Row: {
          id: string;
          client_id: string;
          campaign_id: string;
          external_ad_set_id: string;
          name: string;
          status: EntityStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["ad_sets"]["Row"]> & {
          client_id: string;
          campaign_id: string;
          external_ad_set_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["ad_sets"]["Row"]>;
        Relationships: [];
      };
      creatives: {
        Row: {
          id: string;
          client_id: string;
          name: string;
          type: CreativeType;
          thumbnail_url: string | null;
          preview_url: string | null;
          external_creative_id: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["creatives"]["Row"]> & {
          client_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["creatives"]["Row"]>;
        Relationships: [];
      };
      ads: {
        Row: {
          id: string;
          client_id: string;
          ad_set_id: string;
          external_ad_id: string;
          creative_id: string | null;
          name: string;
          status: EntityStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["ads"]["Row"]> & {
          client_id: string;
          ad_set_id: string;
          external_ad_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["ads"]["Row"]>;
        Relationships: [];
      };
      leads: {
        Row: {
          id: string;
          client_id: string;
          first_name: string;
          last_name: string | null;
          email: string | null;
          phone: string | null;
          source: string | null;
          status: LeadStatus;
          campaign_id: string | null;
          ad_set_id: string | null;
          ad_id: string | null;
          utm_source: string | null;
          utm_medium: string | null;
          utm_campaign: string | null;
          utm_content: string | null;
          utm_term: string | null;
          fbclid: string | null;
          gclid: string | null;
          external_contact_id: string | null;
          external_opportunity_id: string | null;
          lifecycle_source: string | null;
          lifecycle_source_integration_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["leads"]["Row"]> & {
          client_id: string;
          first_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["leads"]["Row"]>;
        Relationships: [];
      };
      lead_status_history: {
        Row: {
          id: string;
          client_id: string;
          lead_id: string;
          previous_status: LeadStatus | null;
          new_status: LeadStatus;
          changed_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["lead_status_history"]["Row"]> & {
          client_id: string;
          lead_id: string;
          new_status: LeadStatus;
        };
        Update: Partial<Database["public"]["Tables"]["lead_status_history"]["Row"]>;
        Relationships: [];
      };
      ad_daily_metrics: {
        Row: {
          id: string;
          client_id: string;
          date: string;
          platform: AdPlatform;
          campaign_id: string;
          ad_set_id: string | null;
          ad_id: string | null;
          spend: number;
          impressions: number;
          reach: number;
          clicks: number;
          leads: number;
          link_clicks: number | null;
          frequency: number | null;
          ctr: number | null;
          cpc: number | null;
          cpm: number | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["ad_daily_metrics"]["Row"]> & {
          client_id: string;
          date: string;
          platform: AdPlatform;
          campaign_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["ad_daily_metrics"]["Row"]>;
        Relationships: [];
      };
      appointments: {
        Row: {
          id: string;
          client_id: string;
          lead_id: string;
          scheduled_at: string;
          status: AppointmentStatus;
          external_appointment_id: string | null;
          lifecycle_source: string | null;
          lifecycle_source_integration_id: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["appointments"]["Row"]> & {
          client_id: string;
          lead_id: string;
          scheduled_at: string;
        };
        Update: Partial<Database["public"]["Tables"]["appointments"]["Row"]>;
        Relationships: [];
      };
      sales: {
        Row: {
          id: string;
          client_id: string;
          lead_id: string;
          revenue: number;
          closed_at: string | null;
          status: SaleStatus;
          external_sale_id: string | null;
          external_opportunity_id: string | null;
          lifecycle_source: string | null;
          lifecycle_source_integration_id: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["sales"]["Row"]> & {
          client_id: string;
          lead_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["sales"]["Row"]>;
        Relationships: [];
      };
      integrations: {
        Row: {
          id: string;
          client_id: string;
          provider: string;
          status: IntegrationStatus;
          category: string;
          display_name: string | null;
          external_account_id: string | null;
          metadata: Record<string, unknown>;
          last_received_at: string | null;
          last_synced_at: string | null;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["integrations"]["Row"]> & {
          client_id: string;
          provider: string;
        };
        Update: Partial<Database["public"]["Tables"]["integrations"]["Row"]>;
        Relationships: [];
      };
      integration_stage_mappings: {
        Row: {
          id: string;
          client_id: string;
          integration_id: string;
          external_stage_id: string | null;
          external_stage_name: string;
          internal_status: LeadStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["integration_stage_mappings"]["Row"]> & {
          client_id: string;
          integration_id: string;
          external_stage_name: string;
          internal_status: LeadStatus;
        };
        Update: Partial<Database["public"]["Tables"]["integration_stage_mappings"]["Row"]>;
        Relationships: [];
      };
      integration_credentials: {
        Row: {
          id: string;
          integration_id: string;
          access_token: string;
          token_expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["integration_credentials"]["Row"]> & {
          integration_id: string;
          access_token: string;
        };
        Update: Partial<Database["public"]["Tables"]["integration_credentials"]["Row"]>;
        Relationships: [];
      };
      webhook_events: {
        Row: {
          id: string;
          provider: string;
          external_event_id: string;
          payload: Record<string, unknown>;
          status: string;
          error: string | null;
          received_at: string;
          processed_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["webhook_events"]["Row"]> & {
          provider: string;
          external_event_id: string;
          payload: Record<string, unknown>;
        };
        Update: Partial<Database["public"]["Tables"]["webhook_events"]["Row"]>;
        Relationships: [];
      };
    };
    Views: {
      v_client_daily_metrics: {
        Row: {
          client_id: string;
          date: string;
          platform: AdPlatform;
          spend: number;
          impressions: number;
          reach: number;
          clicks: number;
          leads: number;
        };
        Relationships: [];
      };
      v_client_funnel_summary: {
        Row: {
          client_id: string;
          total_leads: number;
          contacted_leads: number;
          qualified_leads: number;
          appointment_leads: number;
          customer_leads: number;
        };
        Relationships: [];
      };
      v_client_spend_summary: {
        Row: { client_id: string; total_spend: number | null };
        Relationships: [];
      };
      v_client_revenue_summary: {
        Row: { client_id: string; total_revenue: number | null };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      has_client_access: { Args: { target_client_id: string }; Returns: boolean };
    };
  };
}
