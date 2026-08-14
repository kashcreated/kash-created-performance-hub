import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { getClientIntegrationSummaries } from "@/lib/data/integrations";
import { PageHeader } from "@/components/shared/page-header";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default async function SettingsPage() {
  await requireAdmin();
  const summaries = await getClientIntegrationSummaries();

  const realClients = summaries.filter((s) => !s.isDemo);
  const demoClients = summaries.filter((s) => s.isDemo);

  return (
    <div>
      <PageHeader title="Settings" description="Manage client integrations" />
      <div className="space-y-8 p-6 md:p-8">
        <ClientIntegrationsTable title="Clients" rows={realClients} />
        {demoClients.length > 0 ? (
          <ClientIntegrationsTable title="Demo Clients" rows={demoClients} muted />
        ) : null}
      </div>
    </div>
  );
}

function ClientIntegrationsTable({
  title,
  rows,
  muted,
}: {
  title: string;
  rows: ReturnType<typeof getClientIntegrationSummaries> extends Promise<infer T> ? T : never;
  muted?: boolean;
}) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-foreground">{title}</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Client</TableHead>
            <TableHead>Connected Integrations</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((s) => (
            <TableRow key={s.clientId} className="cursor-pointer">
              <TableCell className="font-medium">
                <Link
                  href={`/settings/${s.clientId}`}
                  className={muted ? "flex items-center gap-2 text-muted-foreground hover:text-primary" : "flex items-center gap-2 hover:text-primary"}
                >
                  {s.clientName}
                  {s.isDemo ? <Badge variant="peach">Demo</Badge> : null}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">{s.connectedCount}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
