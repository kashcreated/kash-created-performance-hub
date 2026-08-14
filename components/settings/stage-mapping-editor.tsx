"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, ArrowRight } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveStageMapping, deleteStageMapping } from "@/app/(app)/settings/actions";
import type { LeadStatus } from "@/lib/types/database.types";
import type { StageMapping } from "@/lib/data/integrations";

const STATUS_OPTIONS: LeadStatus[] = ["new", "contacted", "qualified", "appointment", "closed", "lost"];

interface StageMappingEditorProps {
  clientId: string;
  integrationId: string;
  mappings: StageMapping[];
  externalStageLabel?: string;
}

/** Generic "Pipeline / Status Mapping" editor — works for any CRM connector, not just GoHighLevel. */
export function StageMappingEditor({
  clientId,
  integrationId,
  mappings,
  externalStageLabel = "Pipeline stage name",
}: StageMappingEditorProps) {
  const router = useRouter();
  const [stageName, setStageName] = useState("");
  const [status, setStatus] = useState<LeadStatus>("contacted");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    setError(null);
    setIsPending(true);
    try {
      await saveStageMapping(clientId, integrationId, stageName, status);
      setStageName("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save mapping");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete(id: string) {
    setIsPending(true);
    await deleteStageMapping(clientId, id);
    router.refresh();
    setIsPending(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pipeline / Status Mapping</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Map stage names exactly as they appear in the connected system to the dashboard&rsquo;s status. Unmapped
          stages are skipped and logged as an error rather than guessed.
        </p>

        {mappings.length > 0 ? (
          <ul className="space-y-2">
            {mappings.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface-secondary/50 px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{m.externalStageName}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="capitalize text-muted-foreground">{m.internalStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(m.id)}
                  className="rounded p-1 text-muted-foreground hover:text-danger"
                  aria-label={`Remove mapping for ${m.externalStageName}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No stages mapped yet.</p>
        )}

        <div className="flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <div className="min-w-[10rem] flex-1 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">{externalStageLabel}</label>
            <Input value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="e.g. Qualified Lead" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Dashboard status</label>
            <Select value={status} onValueChange={(v) => setStatus(v as LeadStatus)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleAdd} disabled={isPending || !stageName.trim()}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Add Mapping
          </Button>
        </div>

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
