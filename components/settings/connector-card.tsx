import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ConnectorCardData } from "@/lib/data/integrations";

const STATUS_VARIANT = {
  connected: "sage",
  not_connected: "neutral",
  error: "destructive",
  disabled: "neutral",
} as const;

const STATUS_LABEL = {
  connected: "Connected",
  not_connected: "Not Connected",
  error: "Error",
  disabled: "Disabled",
} as const;

const CATEGORY_LABEL: Record<string, string> = {
  crm: "CRM",
  advertising: "Advertising",
  lead_source: "Lead Source",
  analytics: "Analytics",
  lifecycle: "Lifecycle",
  other: "Other",
};

interface ConnectorCardProps {
  connector: ConnectorCardData;
  clientId: string;
}

export function ConnectorCard({ connector, clientId }: ConnectorCardProps) {
  const isClickable = connector.implemented && !connector.alwaysEnabled;
  const content = (
    <Card className={cn("h-full p-5", isClickable && "cursor-pointer")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {CATEGORY_LABEL[connector.category] ?? connector.category}
          </p>
          <p className="mt-1 text-base font-semibold text-foreground">{connector.displayName}</p>
        </div>
        <Badge variant={connector.alwaysEnabled ? "sage" : STATUS_VARIANT[connector.status]}>
          {connector.alwaysEnabled ? "Always Available" : STATUS_LABEL[connector.status]}
        </Badge>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{connector.description}</p>
      {!connector.implemented ? <p className="mt-3 text-xs text-muted-foreground/70">Coming soon</p> : null}
    </Card>
  );

  if (connector.alwaysEnabled) {
    return (
      <Link href={`/clients/${clientId}/leads`} className="block">
        {content}
      </Link>
    );
  }

  if (isClickable) {
    return (
      <Link href={`/settings/${clientId}/${connector.provider}`} className="block">
        {content}
      </Link>
    );
  }

  return content;
}
