import { notFound } from "next/navigation";
import { getClientById } from "@/lib/data/clients";
import { getCampaignTree } from "@/lib/data/advertising";
import { resolveDateRange } from "@/lib/utils/date-range";
import { PageHeader } from "@/components/shared/page-header";
import { DateRangeSelector } from "@/components/dashboard/date-range-selector";
import { PlatformTabs } from "@/components/advertising/platform-tabs";
import { CampaignTable } from "@/components/advertising/campaign-table";
import type { AdPlatform } from "@/lib/types/database.types";

interface PageProps {
  params: { clientId: string };
  searchParams: { range?: string; start?: string; end?: string; platform?: string };
}

export default async function AdvertisingPage({ params, searchParams }: PageProps) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const range = resolveDateRange(searchParams);
  const platform = (searchParams.platform as AdPlatform | undefined) || undefined;
  const campaigns = await getCampaignTree(client.id, range, platform);

  return (
    <div>
      <PageHeader title="Advertising" description={client.name} />
      <div className="space-y-4 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PlatformTabs active={platform ?? "all"} />
          <DateRangeSelector activePreset={range.preset} startDate={range.startDate} endDate={range.endDate} />
        </div>
        <CampaignTable campaigns={campaigns} />
      </div>
    </div>
  );
}
