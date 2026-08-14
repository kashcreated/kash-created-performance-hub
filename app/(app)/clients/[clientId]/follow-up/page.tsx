import { notFound } from "next/navigation";
import { UserX, PhoneOff, CalendarClock } from "lucide-react";
import { getClientById } from "@/lib/data/clients";
import { getFollowUpData } from "@/lib/data/follow-up";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard, type KpiCardVariant } from "@/components/dashboard/kpi-card";
import { AttentionSection } from "@/components/follow-up/attention-section";
import { formatNumber } from "@/lib/metrics/calculations";

export default async function FollowUpPage({ params }: { params: { clientId: string } }) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const data = await getFollowUpData(client.id);

  const cards: { label: string; value: number; variant?: KpiCardVariant }[] = [
    { label: "New", value: data.counts.newCount, variant: "blue" },
    {
      label: "Awaiting Contact",
      value: data.counts.awaitingContact,
      variant: data.counts.awaitingContact > 0 ? "peach" : undefined,
    },
    { label: "Contacted", value: data.counts.contacted },
    { label: "Qualified", value: data.counts.qualified, variant: "sage" },
    { label: "Appointments", value: data.counts.appointments },
    { label: "Lost", value: data.counts.lost },
  ];

  return (
    <div>
      <PageHeader title="Follow-Up" description={client.name} />

      <div className="space-y-6 p-6 md:p-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {cards.map((card) => (
            <KpiCard key={card.label} label={card.label} value={formatNumber(card.value)} variant={card.variant} />
          ))}
        </div>

        <div>
          <h2 className="mb-3 text-sm font-semibold text-foreground">Leads Needing Attention</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <AttentionSection
              icon={PhoneOff}
              title="Not Contacted in 24h"
              items={data.notContactedWithin24h}
              emptyMessage="All new leads have been contacted on time."
            />
            <AttentionSection
              icon={UserX}
              title="Qualified, No Appointment"
              items={data.qualifiedWithoutAppointment}
              emptyMessage="Every qualified lead has an appointment booked."
            />
            <AttentionSection
              icon={CalendarClock}
              title="Appointments Missing Outcome"
              items={data.appointmentsWithoutOutcome}
              emptyMessage="No overdue appointments — all outcomes are recorded."
            />
          </div>
        </div>
      </div>
    </div>
  );
}
