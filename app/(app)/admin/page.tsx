import Link from "next/link";
import { requireAdmin, getAccessibleClients } from "@/lib/auth/session";
import { getMetricsByClient, sumMetrics } from "@/lib/data/metrics";
import { resolveDateRange, getPriorPeriod } from "@/lib/utils/date-range";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DateRangeSelector } from "@/components/dashboard/date-range-selector";
import { KpiCard, type KpiCardVariant } from "@/components/dashboard/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Building2 } from "lucide-react";
import {
  costPerLead,
  formatCurrency,
  formatCurrencyPrecise,
  formatMultiplier,
  formatNumber,
  percentChange,
  returnOnAdSpend,
} from "@/lib/metrics/calculations";
import { greeting } from "@/lib/utils/greeting";

interface PageProps {
  searchParams: { range?: string; start?: string; end?: string };
}

export default async function AdminOverviewPage({ searchParams }: PageProps) {
  const user = await requireAdmin();

  const range = resolveDateRange(searchParams);
  const priorRange = getPriorPeriod(range);

  const [clients, metricsByClient, priorMetricsByClient] = await Promise.all([
    getAccessibleClients(),
    getMetricsByClient(range),
    getMetricsByClient({ ...priorRange, preset: "custom" }),
  ]);

  const totals = sumMetrics(Array.from(metricsByClient.values()));
  const priorTotals = sumMetrics(Array.from(priorMetricsByClient.values()));
  const roas = returnOnAdSpend(totals.revenue, totals.spend);
  const priorRoas = returnOnAdSpend(priorTotals.revenue, priorTotals.spend);

  const heroKpis: { label: string; value: string; variant: KpiCardVariant; change: number | null }[] = [
    {
      label: "Revenue",
      value: formatCurrency(totals.revenue),
      variant: "primary",
      change: percentChange(totals.revenue, priorTotals.revenue),
    },
    {
      label: "ROAS",
      value: formatMultiplier(roas),
      variant: "blue",
      change: roas !== null && priorRoas !== null ? percentChange(roas, priorRoas) : null,
    },
    {
      label: "Appointments",
      value: formatNumber(totals.appointmentLeads),
      variant: "peach",
      change: percentChange(totals.appointmentLeads, priorTotals.appointmentLeads),
    },
  ];

  const supportingKpis: { label: string; value: string; variant?: KpiCardVariant }[] = [
    { label: "Total Ad Spend", value: formatCurrency(totals.spend) },
    { label: "Total Leads", value: formatNumber(totals.totalLeads), variant: "blue" },
    { label: "Qualified Leads", value: formatNumber(totals.qualifiedLeads), variant: "sage" },
    { label: "Customers", value: formatNumber(totals.customerLeads) },
  ];

  return (
    <div>
      <DashboardHeader
        greeting={greeting()}
        subtitle={`${user.fullName || "Welcome back"} — here's how the agency is performing across every client.`}
        action={<DateRangeSelector activePreset={range.preset} startDate={range.startDate} endDate={range.endDate} />}
      />

      <div className="space-y-6 px-6 pb-8 md:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {heroKpis.map((kpi) => (
            <KpiCard key={kpi.label} size="lg" label={kpi.label} value={kpi.value} variant={kpi.variant} change={kpi.change} />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {supportingKpis.map((kpi) => (
            <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} variant={kpi.variant} />
          ))}
        </div>

        {clients.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No clients yet"
            description="Client accounts will appear here once they're created."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Spend</TableHead>
                <TableHead>Leads</TableHead>
                <TableHead>CPL</TableHead>
                <TableHead>Qualified</TableHead>
                <TableHead>Appointments</TableHead>
                <TableHead>Customers</TableHead>
                <TableHead>Revenue</TableHead>
                <TableHead>ROAS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((client) => {
                const m = metricsByClient.get(client.id);
                return (
                  <TableRow key={client.id} className="cursor-pointer">
                    <TableCell className="font-medium">
                      <Link href={`/clients/${client.id}`} className="block hover:text-primary">
                        {client.name}
                      </Link>
                    </TableCell>
                    <TableCell>{formatCurrency(m?.spend ?? 0)}</TableCell>
                    <TableCell>{formatNumber(m?.totalLeads ?? 0)}</TableCell>
                    <TableCell>{formatCurrencyPrecise(costPerLead(m?.spend ?? 0, m?.totalLeads ?? 0))}</TableCell>
                    <TableCell>{formatNumber(m?.qualifiedLeads ?? 0)}</TableCell>
                    <TableCell>{formatNumber(m?.appointmentLeads ?? 0)}</TableCell>
                    <TableCell>{formatNumber(m?.customerLeads ?? 0)}</TableCell>
                    <TableCell>{formatCurrency(m?.revenue ?? 0)}</TableCell>
                    <TableCell className="font-medium text-primary">
                      {formatMultiplier(returnOnAdSpend(m?.revenue ?? 0, m?.spend ?? 0))}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
