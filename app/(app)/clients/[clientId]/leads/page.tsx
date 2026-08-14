import { notFound } from "next/navigation";
import { getClientById } from "@/lib/data/clients";
import { getLeadFilterOptions, getLeads } from "@/lib/data/leads";
import { PageHeader } from "@/components/shared/page-header";
import { LeadsFilters } from "@/components/leads/leads-filters";
import { LeadsTable } from "@/components/leads/leads-table";
import type { LeadStatus } from "@/lib/types/database.types";

interface PageProps {
  params: { clientId: string };
  searchParams: { q?: string; status?: string; source?: string; campaign?: string };
}

export default async function LeadsPage({ params, searchParams }: PageProps) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const [leads, filterOptions] = await Promise.all([
    getLeads(client.id, {
      search: searchParams.q,
      status: searchParams.status as LeadStatus | undefined,
      source: searchParams.source,
      campaignId: searchParams.campaign,
    }),
    getLeadFilterOptions(client.id),
  ]);

  return (
    <div>
      <PageHeader title="Leads" description={client.name} />
      <div className="space-y-4 p-6 md:p-8">
        <LeadsFilters sources={filterOptions.sources} campaigns={filterOptions.campaigns} />
        <LeadsTable clientId={client.id} leads={leads} />
      </div>
    </div>
  );
}
