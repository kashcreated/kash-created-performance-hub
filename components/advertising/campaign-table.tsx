"use client";

import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdMetricsSummary, AdRow, AdSetRow, CampaignRow } from "@/lib/data/advertising";
import {
  clickThroughRate,
  costPerAppointment,
  costPerClick,
  costPerLead,
  formatCurrency,
  formatCurrencyPrecise,
  formatMultiplier,
  formatNumber,
  formatPercent,
  leadQualityRate,
  returnOnAdSpend,
} from "@/lib/metrics/calculations";

interface CampaignTableProps {
  campaigns: CampaignRow[];
}

export function CampaignTable({ campaigns }: CampaignTableProps) {
  const [expandedCampaigns, setExpandedCampaigns] = useState<Set<string>>(new Set());
  const [expandedAdSets, setExpandedAdSets] = useState<Set<string>>(new Set());

  function toggle(set: Set<string>, id: string, setter: (s: Set<string>) => void) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  if (campaigns.length === 0) {
    return (
      <EmptyState
        icon={Megaphone}
        title="No campaigns for this platform yet"
        description="Once ad accounts are connected, campaigns will appear here with full reporting."
      />
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[16rem]">Campaign</TableHead>
          <TableHead>Spend</TableHead>
          <TableHead>Impressions</TableHead>
          <TableHead>Clicks</TableHead>
          <TableHead>CTR</TableHead>
          <TableHead>CPC</TableHead>
          <TableHead>Leads</TableHead>
          <TableHead>CPL</TableHead>
          <TableHead>Qualified</TableHead>
          <TableHead className="text-primary">Lead Quality %</TableHead>
          <TableHead>Appointments</TableHead>
          <TableHead>Cost / Appt</TableHead>
          <TableHead>Customers</TableHead>
          <TableHead>Revenue</TableHead>
          <TableHead>ROAS</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {campaigns.map((campaign) => {
          const isExpanded = expandedCampaigns.has(campaign.id);
          return (
            <Fragment key={campaign.id}>
              <MetricsRow
                name={campaign.name}
                depth={0}
                metrics={campaign.metrics}
                expandable={campaign.adSets.length > 0}
                expanded={isExpanded}
                onToggle={() => toggle(expandedCampaigns, campaign.id, setExpandedCampaigns)}
              />
              {isExpanded &&
                campaign.adSets.map((adSet) => (
                  <AdSetRows
                    key={adSet.id}
                    adSet={adSet}
                    expanded={expandedAdSets.has(adSet.id)}
                    onToggle={() => toggle(expandedAdSets, adSet.id, setExpandedAdSets)}
                  />
                ))}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

function AdSetRows({ adSet, expanded, onToggle }: { adSet: AdSetRow; expanded: boolean; onToggle: () => void }) {
  return (
    <>
      <MetricsRow
        name={adSet.name}
        depth={1}
        metrics={adSet.metrics}
        expandable={adSet.ads.length > 0}
        expanded={expanded}
        onToggle={onToggle}
      />
      {expanded && adSet.ads.map((ad) => <MetricsRow key={ad.id} name={ad.name} depth={2} metrics={ad.metrics} />)}
    </>
  );
}

interface MetricsRowProps {
  name: string;
  depth: 0 | 1 | 2;
  metrics: AdMetricsSummary;
  expandable?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
}

function MetricsRow({ name, depth, metrics, expandable, expanded, onToggle }: MetricsRowProps) {
  const cpl = costPerLead(metrics.spend, metrics.totalLeads);
  const quality = leadQualityRate(metrics.qualifiedLeads, metrics.totalLeads);
  const cpa = costPerAppointment(metrics.spend, metrics.appointmentLeads);
  const roas = returnOnAdSpend(metrics.revenue, metrics.spend);
  const ctr = clickThroughRate(metrics.clicks, metrics.impressions);
  const cpc = costPerClick(metrics.spend, metrics.clicks);

  return (
    <TableRow className={cn(depth > 0 && "bg-secondary/10")}>
      <TableCell>
        <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 1.25}rem` }}>
          {expandable ? (
            <button
              type="button"
              onClick={onToggle}
              className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label={expanded ? "Collapse" : "Expand"}
            >
              <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-90")} />
            </button>
          ) : (
            <span className="w-4" />
          )}
          <span className={cn("font-medium", depth === 0 ? "text-foreground" : "text-muted-foreground")}>
            {name}
          </span>
        </div>
      </TableCell>
      <TableCell>{formatCurrency(metrics.spend)}</TableCell>
      <TableCell>{formatNumber(metrics.impressions)}</TableCell>
      <TableCell>{formatNumber(metrics.clicks)}</TableCell>
      <TableCell>{formatPercent(ctr, 2)}</TableCell>
      <TableCell>{formatCurrencyPrecise(cpc)}</TableCell>
      <TableCell>{formatNumber(metrics.totalLeads)}</TableCell>
      <TableCell>{formatCurrencyPrecise(cpl)}</TableCell>
      <TableCell>{formatNumber(metrics.qualifiedLeads)}</TableCell>
      <TableCell className="font-semibold text-primary">{formatPercent(quality)}</TableCell>
      <TableCell>{formatNumber(metrics.appointmentLeads)}</TableCell>
      <TableCell>{formatCurrencyPrecise(cpa)}</TableCell>
      <TableCell>{formatNumber(metrics.customerLeads)}</TableCell>
      <TableCell>{formatCurrency(metrics.revenue)}</TableCell>
      <TableCell className="font-medium">{formatMultiplier(roas)}</TableCell>
    </TableRow>
  );
}
