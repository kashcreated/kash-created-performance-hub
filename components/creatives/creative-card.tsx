import Image from "next/image";
import { ImageIcon, PlayCircle, GalleryHorizontal, FileQuestion } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  costPerLead,
  formatCurrency,
  formatCurrencyPrecise,
  formatMultiplier,
  formatNumber,
  formatPercent,
  leadQualityRate,
  returnOnAdSpend,
} from "@/lib/metrics/calculations";
import { cn } from "@/lib/utils";
import type { CreativePerformance } from "@/lib/data/creatives";

const TYPE_ICON: Record<CreativePerformance["type"], typeof ImageIcon> = {
  image: ImageIcon,
  video: PlayCircle,
  carousel: GalleryHorizontal,
  other: FileQuestion,
};

/** Cycled by creative id so the placeholder gallery reads as a cohesive set, not random noise. */
const PLACEHOLDER_TREATMENTS = ["gradient-blue", "gradient-sage", "gradient-peach"];

export function CreativeCard({ creative }: { creative: CreativePerformance }) {
  const Icon = TYPE_ICON[creative.type];
  const cpl = costPerLead(creative.spend, creative.totalLeads);
  const quality = leadQualityRate(creative.qualifiedLeads, creative.totalLeads);
  const roas = returnOnAdSpend(creative.revenue, creative.spend);
  const placeholderTreatment =
    PLACEHOLDER_TREATMENTS[hashString(creative.id) % PLACEHOLDER_TREATMENTS.length];

  return (
    <Card className="overflow-hidden">
      <div
        className={cn(
          "relative flex h-48 items-center justify-center",
          !creative.thumbnailUrl && placeholderTreatment
        )}
      >
        {creative.thumbnailUrl ? (
          <Image
            src={creative.thumbnailUrl}
            alt={creative.name}
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className="object-cover"
          />
        ) : (
          <Icon className="h-9 w-9 text-primary/50" strokeWidth={1.5} />
        )}
        {creative.platform ? (
          <Badge variant="secondary" className="absolute right-3 top-3 capitalize">
            {creative.platform}
          </Badge>
        ) : null}
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="truncate text-sm font-semibold text-foreground" title={creative.name}>
            {creative.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">{creative.campaignName ?? "—"}</p>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-xs">
          <Metric label="Spend" value={formatCurrency(creative.spend)} />
          <Metric label="CPL" value={formatCurrencyPrecise(cpl)} />
          <Metric label="Appointments" value={formatNumber(creative.appointmentLeads)} />
          <Metric label="Revenue" value={formatCurrency(creative.revenue)} />
          <div className="col-span-2">
            <Metric label="ROAS" value={formatMultiplier(roas)} />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-full bg-surface-sage px-3.5 py-2">
          <span className="text-xs font-medium text-sage">Qualification Rate</span>
          <span className="text-sm font-semibold text-sage">{formatPercent(quality)}</span>
        </div>
      </div>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}
