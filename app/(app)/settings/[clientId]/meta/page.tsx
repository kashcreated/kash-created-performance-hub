import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getIntegrationDetail } from "@/lib/data/integrations";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ConnectMetaForm } from "@/components/settings/connect-meta-form";

export default async function MetaSettingsPage({ params }: { params: { clientId: string } }) {
  await requireAdmin();

  const integration = await getIntegrationDetail(params.clientId, "meta");
  if (!integration) notFound();

  const isConnected = integration.status === "connected" && !!integration.externalAccountId;

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-border px-6 py-6 md:px-8">
        <Link
          href={`/settings/${params.clientId}`}
          className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Integrations
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{integration.clientName} — Meta Ads</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 p-6 md:p-8 lg:grid-cols-2">
        <ConnectMetaForm clientId={integration.clientId} currentAccountId={integration.externalAccountId} isConnected={isConnected} />

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <StatusRow label="Status" value={integration.status.replace("_", " ")} />
            <StatusRow label="Ad Account" value={integration.externalAccountId ?? "—"} />
            <StatusRow
              label="Last Successful Sync"
              value={integration.lastSyncedAt ? format(new Date(integration.lastSyncedAt), "MMM d, yyyy 'at' h:mm a") : "Never"}
            />
            <StatusRow
              label="Last Sync Attempt"
              value={integration.lastReceivedAt ? format(new Date(integration.lastReceivedAt), "MMM d, yyyy 'at' h:mm a") : "Never"}
            />
            {integration.lastError ? (
              <div className="rounded-lg border border-danger/30 bg-danger/5 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-danger">Error</p>
                <p className="mt-1 text-foreground">{integration.lastError}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-2 last:border-0 last:pb-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium capitalize text-foreground">{value}</span>
    </div>
  );
}
