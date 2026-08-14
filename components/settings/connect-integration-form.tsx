"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { connectIntegration, disconnectIntegration } from "@/app/(app)/settings/actions";

interface ConnectIntegrationFormProps {
  clientId: string;
  provider: string;
  displayName: string;
  accountIdLabel: string;
  accountIdHelp: string;
  currentAccountId: string | null;
  isConnected: boolean;
}

export function ConnectIntegrationForm({
  clientId,
  provider,
  displayName,
  accountIdLabel,
  accountIdHelp,
  currentAccountId,
  isConnected,
}: ConnectIntegrationFormProps) {
  const router = useRouter();
  const [accountId, setAccountId] = useState(currentAccountId ?? "");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    setError(null);
    setIsPending(true);
    try {
      await connectIntegration(clientId, provider, accountId);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDisconnect() {
    setError(null);
    setIsPending(true);
    try {
      await disconnectIntegration(clientId, provider);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to disconnect");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{displayName} Connection</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="accountId">{accountIdLabel}</Label>
          <Input id="accountId" value={accountId} onChange={(e) => setAccountId(e.target.value)} />
          <p className="text-xs text-muted-foreground">{accountIdHelp}</p>
        </div>

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <div className="flex gap-2">
          <Button onClick={handleConnect} disabled={isPending || !accountId.trim()}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isConnected ? "Update Connection" : "Connect"}
          </Button>
          {isConnected ? (
            <Button variant="outline" onClick={handleDisconnect} disabled={isPending}>
              Disconnect
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
