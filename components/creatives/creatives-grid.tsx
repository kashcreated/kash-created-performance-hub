"use client";

import { useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { ImageIcon } from "lucide-react";
import { CreativeCard } from "./creative-card";
import { costPerLead, leadQualityRate, returnOnAdSpend } from "@/lib/metrics/calculations";
import type { CreativePerformance } from "@/lib/data/creatives";

type SortKey = "spend" | "cpl" | "qualification_rate" | "appointments" | "revenue" | "roas";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "spend", label: "Spend" },
  { value: "cpl", label: "Cost Per Lead" },
  { value: "qualification_rate", label: "Qualification Rate" },
  { value: "appointments", label: "Appointments" },
  { value: "revenue", label: "Revenue" },
  { value: "roas", label: "ROAS" },
];

function sortValue(creative: CreativePerformance, key: SortKey): number {
  switch (key) {
    case "spend":
      return creative.spend;
    case "cpl":
      return costPerLead(creative.spend, creative.totalLeads) ?? -1;
    case "qualification_rate":
      return leadQualityRate(creative.qualifiedLeads, creative.totalLeads) ?? -1;
    case "appointments":
      return creative.appointmentLeads;
    case "revenue":
      return creative.revenue;
    case "roas":
      return returnOnAdSpend(creative.revenue, creative.spend) ?? -1;
    default:
      return 0;
  }
}

export function CreativesGrid({ creatives }: { creatives: CreativePerformance[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("revenue");

  const sorted = useMemo(
    () => [...creatives].sort((a, b) => sortValue(b, sortKey) - sortValue(a, sortKey)),
    [creatives, sortKey]
  );

  if (creatives.length === 0) {
    return (
      <EmptyState
        icon={ImageIcon}
        title="No creatives yet"
        description="Creative performance will appear here once ads with creative assets are running."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <span className="text-xs font-medium text-muted-foreground">Sort by</span>
        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sorted.map((creative) => (
          <CreativeCard key={creative.id} creative={creative} />
        ))}
      </div>
    </div>
  );
}
