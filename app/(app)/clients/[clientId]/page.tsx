import { notFound } from "next/navigation";
import { getClientById } from "@/lib/data/clients";
import { getClientMetrics } from "@/lib/data/metrics";
import { resolveDateRange, getPriorPeriod } from "@/lib/utils/date-range";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DateRangeSelector } from "@/components/dashboard/date-range-selector";
import { KpiCard, type KpiCardVariant } from "@/components/dashboard/kpi-card";
import { Funnel } from "@/components/dashboard/funnel";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  costPerAcquisition,
  costPerAppointment,
  costPerLead,
  costPerQualifiedLead,
  formatCurrency,
  formatCurrencyPrecise,
  formatMultiplier,
  formatNumber,
  percentChange,
  returnOnAdSpend,
} from "@/lib/metrics/calculations";
import { greeting } from "@/lib/utils/greeting";

interface PageProps {
  params: { clientId: string };
  searchParams: { range?: string; start?: string; end?: string };
}

export default async function ClientOverviewPage({ params, searchParams }: PageProps) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const range = resolveDateRange(searchParams);
  const priorRange = getPriorPeriod(range);

  const [metrics, priorMetrics] = await Promise.all([
    getClientMetrics(range, client.id),
    getClientMetrics({ ...priorRange, preset: "custom" }, client.id),
  ]);

  const revenue = metrics.revenue;
  const roas = returnOnAdSpend(revenue, metrics.spend);
  const priorRoas = returnOnAdSpend(priorMetrics.revenue, priorMetrics.spend);

  const heroKpis: { label: string; value: string; variant: KpiCardVariant; change: number | null }[] = [
    {
      label: "Revenue",
      value: formatCurrency(revenue),
      variant: "primary",
      change: percentChange(revenue, priorMetrics.revenue),
    },
    {
      label: "ROAS",
      value: formatMultiplier(roas),
      variant: "blue",
      change: roas !== null && priorRoas !== null ? percentChange(roas, priorRoas) : null,
    },
    {
      label: "Appointments",
      value: formatNumber(metrics.appointmentLeads),
      variant: "peach",
      change: percentChange(metrics.appointmentLeads, priorMetrics.appointmentLeads),
    },
  ];

  const supportingKpis: { label: string; value: string; variant?: KpiCardVariant }[] = [
    { label: "Ad Spend", value: formatCurrency(metrics.spend) },
    { label: "Leads", value: formatNumber(metrics.totalLeads), variant: "blue" },
    { label: "Cost Per Lead", value: formatCurrencyPrecise(costPerLead(metrics.spend, metrics.totalLeads)) },
    { label: "Qualified Leads", value: formatNumber(metrics.qualifiedLeads), variant: "sage" },
    {
      label: "Cost Per Qualified Lead",
      value: formatCurrencyPrecise(costPerQualifiedLead(metrics.spend, metrics.qualifiedLeads)),
    },
    {
      label: "Cost Per Appointment",
      value: formatCurrencyPrecise(costPerAppointment(metrics.spend, metrics.appointmentLeads)),
    },
    { label: "Customers", value: formatNumber(metrics.customerLeads) },
    {
      label: "Cost Per Acquisition",
      value: formatCurrencyPrecise(costPerAcquisition(metrics.spend, metrics.customerLeads)),
    },
  ];

  const funnelStages = [
    { label: "Leads", value: metrics.totalLeads },
    { label: "Contacted", value: metrics.contactedLeads },
    { label: "Qualified", value: metrics.qualifiedLeads },
    { label: "Appointments", value: metrics.appointmentLeads },
    { label: "Customers", value: metrics.customerLeads },
  ];

  return (
    <div>
      <DashboardHeader
        greeting={greeting()}
        subtitle={`Here's how ${client.name}'s campaigns are performing.`}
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

        <Card>
          <CardHeader>
            <CardTitle>Lead-to-Customer Funnel</CardTitle>
          </CardHeader>
          <CardContent className="pb-8">
            <Funnel stages={funnelStages} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
