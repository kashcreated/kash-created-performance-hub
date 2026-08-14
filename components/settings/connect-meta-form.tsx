"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { connectMetaAccount, disconnectMetaAccount, syncMetaNow, type HistoricalRangePreset } from "@/app/(app)/settings/meta-actions";

const RANGE_OPTIONS: { value: HistoricalRangePreset; label: string }[] = [
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "last_90_days", label: "Last 90 Days" },
  { value: "last_6_months", label: "Last 6 Months" },
  { value: "custom", label: "Custom Range" },
];

interface ConnectMetaFormProps {
  clientId: string;
  currentAccountId: string | null;
  isConnected: boolean;
}

export function ConnectMetaForm({ clientId, currentAccountId, isConnected }: ConnectMetaFormProps) {
  const router = useRouter();
  const [accountId, setAccountId] = useState(currentAccountId ?? "");
  const [accessToken, setAccessToken] = useState("");
  const [range, setRange] = useState<HistoricalRangePreset>("last_30_days");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  async function handleConnect() {
    setError(null);
    setResult(null);
    setIsPending(true);
    try {
      const res = await connectMetaAccount(clientId, accountId, accessToken, range, customStart, customEnd);
      setResult(res.message);
      setAccessToken("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to connect");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDisconnect() {
    setIsPending(true);
    await disconnectMetaAccount(clientId);
    router.refresh();
    setIsPending(false);
  }

  async function handleSyncNow() {
    setError(null);
    setResult(null);
    setIsSyncing(true);
    try {
      const res = await syncMetaNow(clientId);
      setResult(res.message);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Meta Ads Connection</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="metaAccountId">Ad Account ID</Label>
          <Input
            id="metaAccountId"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            placeholder="act_1234567890"
          />
          <p className="text-xs text-muted-foreground">
            Found in Meta Ads Manager, top-left account switcher, or in the URL of Ads Manager.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="metaAccessToken">Access Token</Label>
          <Input
            id="metaAccessToken"
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder={isConnected ? "•••••••••••••••• (leave blank to keep current)" : "EAAxxxxxxxxxxxxx…"}
          />
          <p className="text-xs text-muted-foreground">
            A System User access token from your Business Manager, scoped to <code className="rounded bg-surface-secondary px-1 py-0.5">ads_read</code>. Never displayed once saved.
          </p>
        </div>

        {!isConnected ? (
          <div className="space-y-2">
            <Label>Historical data to import</Label>
            <Select value={range} onValueChange={(v) => setRange(v as HistoricalRangePreset)}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGE_OPTIONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {range === "custom" ? (
              <div className="flex items-center gap-2 pt-1">
                <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-40" />
                <span className="text-xs text-muted-foreground">to</span>
                <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-40" />
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {result ? <p className="text-sm text-success">{result}</p> : null}

        <div className="flex flex-wrap gap-2">
          <Button onClick={handleConnect} disabled={isPending || !accountId.trim() || (!isConnected && !accessToken.trim())}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isConnected ? "Update Connection" : "Connect & Import History"}
          </Button>
          {isConnected ? (
            <>
              <Button variant="outline" onClick={handleSyncNow} disabled={isSyncing}>
                {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Sync Now
              </Button>
              <Button variant="outline" onClick={handleDisconnect} disabled={isPending}>
                Disconnect
              </Button>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
