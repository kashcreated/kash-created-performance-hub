import { notFound } from "next/navigation";
import { getClientById } from "@/lib/data/clients";
import { getCreativePerformance } from "@/lib/data/creatives";
import { resolveDateRange } from "@/lib/utils/date-range";
import { PageHeader } from "@/components/shared/page-header";
import { DateRangeSelector } from "@/components/dashboard/date-range-selector";
import { CreativesGrid } from "@/components/creatives/creatives-grid";

interface PageProps {
  params: { clientId: string };
  searchParams: { range?: string; start?: string; end?: string };
}

export default async function CreativesPage({ params, searchParams }: PageProps) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const range = resolveDateRange(searchParams);
  const creatives = await getCreativePerformance(client.id, range);

  return (
    <div>
      <PageHeader title="Creative Performance" description={client.name} />
      <div className="space-y-4 p-6 md:p-8">
        <DateRangeSelector activePreset={range.preset} startDate={range.startDate} endDate={range.endDate} />
        <CreativesGrid creatives={creatives} />
      </div>
    </div>
  );
}
