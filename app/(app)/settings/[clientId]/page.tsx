import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getClientById } from "@/lib/data/clients";
import { getConnectorsForClient } from "@/lib/data/integrations";
import { ConnectorCard } from "@/components/settings/connector-card";

export default async function ClientIntegrationsPage({ params }: { params: { clientId: string } }) {
  await requireAdmin();

  const client = await getClientById(params.clientId);
  if (!client) notFound();

  const connectors = await getConnectorsForClient(client.id);

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-border px-6 py-6 md:px-8">
        <Link href="/settings" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Settings
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{client.name}</h1>
          <p className="text-sm text-muted-foreground">Integrations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3 md:p-8">
        {connectors.map((connector) => (
          <ConnectorCard key={connector.provider} connector={connector} clientId={client.id} />
        ))}
      </div>
    </div>
  );
}
