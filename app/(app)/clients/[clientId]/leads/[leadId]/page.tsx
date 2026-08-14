import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { getClientById } from "@/lib/data/clients";
import { getLeadById } from "@/lib/data/leads";
import { getCurrentUser } from "@/lib/auth/session";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LeadStatusBadge, SaleStatusBadge } from "@/components/shared/status-badge";
import { LeadTimeline } from "@/components/leads/lead-timeline";
import { ManualLeadEditor } from "@/components/leads/manual-lead-editor";
import { formatCurrencyPrecise } from "@/lib/metrics/calculations";

interface PageProps {
  params: { clientId: string; leadId: string };
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm text-foreground">{value || "—"}</p>
    </div>
  );
}

export default async function LeadDetailPage({ params }: PageProps) {
  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const lead = await getLeadById(client.id, params.leadId);
  if (!lead) notFound();

  const user = await getCurrentUser();
  const isAdmin = user?.role === "admin";

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-border px-6 py-6 md:px-8">
        <Link
          href={`/clients/${client.id}/leads`}
          className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Leads
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {lead.firstName} {lead.lastName ?? ""}
          </h1>
          <div className="flex items-center gap-3">
            {lead.lifecycleSource ? (
              <span className="text-xs capitalize text-muted-foreground">via {lead.lifecycleSource}</span>
            ) : null}
            <LeadStatusBadge status={lead.status} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 p-6 md:p-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name" value={`${lead.firstName} ${lead.lastName ?? ""}`.trim()} />
              <Field label="Source" value={lead.source} />
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <Field label="Email" value={lead.email} />
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <Field label="Phone" value={lead.phone} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lead Journey</CardTitle>
            </CardHeader>
            <CardContent>
              <LeadTimeline history={lead.statusHistory} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {isAdmin ? (
            <ManualLeadEditor clientId={client.id} leadId={lead.id} currentStatus={lead.status} />
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Attribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Campaign" value={lead.campaign?.name ?? null} />
              <Field label="Ad Set" value={lead.adSet?.name ?? null} />
              <Field label="Ad" value={lead.ad?.name ?? null} />
              <Field label="Creative" value={lead.creative?.name ?? null} />
              <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
                <Field label="UTM Source" value={lead.utm.source} />
                <Field label="UTM Medium" value={lead.utm.medium} />
                <Field label="UTM Campaign" value={lead.utm.campaign} />
                <Field label="UTM Content" value={lead.utm.content} />
                <Field label="UTM Term" value={lead.utm.term} />
                <Field label="Click ID" value={lead.fbclid || lead.gclid} />
              </div>
            </CardContent>
          </Card>

          {lead.appointment ? (
            <Card>
              <CardHeader>
                <CardTitle>Appointment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Field
                  label="Scheduled"
                  value={format(new Date(lead.appointment.scheduledAt), "MMM d, yyyy 'at' h:mm a")}
                />
                <Field label="Status" value={lead.appointment.status.replace("_", " ")} />
              </CardContent>
            </Card>
          ) : null}

          {lead.sale ? (
            <Card className="border-primary/40 bg-primary/5">
              <CardHeader>
                <CardTitle>Revenue</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Revenue</p>
                  <p className="mt-0.5 text-xl font-semibold text-primary">
                    {formatCurrencyPrecise(lead.sale.revenue)}
                  </p>
                </div>
                <Field
                  label="Close Date"
                  value={lead.sale.closedAt ? format(new Date(lead.sale.closedAt), "MMM d, yyyy") : null}
                />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p>
                  <div className="mt-1">
                    <SaleStatusBadge status={lead.sale.status} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
