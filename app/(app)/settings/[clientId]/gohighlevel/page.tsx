import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Activity } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getIntegrationDetail, getStageMappings, getRecentWebhookEvents } from "@/lib/data/integrations";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { ConnectIntegrationForm } from "@/components/settings/connect-integration-form";
import { StageMappingEditor } from "@/components/settings/stage-mapping-editor";
import { TestModePanel } from "@/components/settings/test-mode-panel";

export default async function GoHighLevelSettingsPage({ params }: { params: { clientId: string } }) {
  await requireAdmin();

  const integration = await getIntegrationDetail(params.clientId, "gohighlevel");
  if (!integration) notFound();

  const [mappings, recentEvents] = await Promise.all([
    getStageMappings(integration.integrationId),
    getRecentWebhookEvents("gohighlevel", integration.externalAccountId, "location_id"),
  ]);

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
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {integration.clientName} — GoHighLevel
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 p-6 md:p-8 lg:grid-cols-2">
        <div className="space-y-6">
          <ConnectIntegrationForm
            clientId={integration.clientId}
            provider="gohighlevel"
            displayName="GoHighLevel"
            accountIdLabel="Location ID"
            accountIdHelp="Found in GoHighLevel under Settings → Business Profile, or in the sub-account URL."
            currentAccountId={integration.externalAccountId}
            isConnected={isConnected}
          />

          {integration.lastError ? (
            <Card className="border-danger/30 bg-danger/5">
              <CardHeader>
                <CardTitle className="text-danger">Last Error</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-foreground">{integration.lastError}</p>
              </CardContent>
            </Card>
          ) : null}

          {isConnected ? (
            <StageMappingEditor
              clientId={integration.clientId}
              integrationId={integration.integrationId}
              mappings={mappings}
              externalStageLabel="GoHighLevel pipeline stage name"
            />
          ) : null}
        </div>

        <div className="space-y-6">
          {isConnected ? (
            <TestModePanel clientId={integration.clientId} locationId={integration.externalAccountId!} />
          ) : (
            <EmptyState title="Connect GoHighLevel first" description="Enter a Location ID and connect before testing or mapping stages." />
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Recent Webhook Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No webhook events received yet.</p>
              ) : (
                <ul className="space-y-2">
                  {recentEvents.map((event) => (
                    <li key={event.id} className="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <span className="font-medium text-foreground">{event.eventType ?? "unknown"}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {format(new Date(event.receivedAt), "MMM d, h:mm:ss a")}
                        </span>
                      </div>
                      <span
                        className={
                          event.status === "processed"
                            ? "text-sm text-success"
                            : event.status === "failed"
                              ? "text-sm text-danger"
                              : "text-sm text-muted-foreground"
                        }
                      >
                        {event.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
