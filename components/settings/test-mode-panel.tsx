"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, FlaskConical, RefreshCw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sendGhlTestEvent, reprocessFailedGhlEvents } from "@/app/(app)/settings/actions";
import { GHL_EVENT_TYPES, type GhlEventType } from "@/lib/integrations/gohighlevel/parser";

const EVENT_LABELS: Record<GhlEventType, string> = {
  "contact.upsert": "1. New Contact",
  "opportunity.stage_changed": "2. Pipeline Stage Changed",
  "appointment.upsert": "3. Appointment Booked",
  "opportunity.won": "4. Opportunity Won",
  "opportunity.lost": "Opportunity Lost",
};

export function TestModePanel({ clientId, locationId }: { clientId: string; locationId: string }) {
  const router = useRouter();
  const [eventType, setEventType] = useState<GhlEventType>("contact.upsert");
  const [isSending, setIsSending] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleSendTest() {
    setResult(null);
    setIsSending(true);
    const res = await sendGhlTestEvent(clientId, locationId, eventType);
    setResult(`HTTP ${res.httpStatus} — ${JSON.stringify(res.body)}`);
    router.refresh();
    setIsSending(false);
  }

  async function handleReprocess() {
    setResult(null);
    setIsSyncing(true);
    const res = await reprocessFailedGhlEvents(clientId, locationId);
    setResult(`Reprocessed ${res.total}: ${res.succeeded} succeeded, ${res.stillFailing} still failing`);
    router.refresh();
    setIsSyncing(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4" />
          Test Mode
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Sends a realistic sample payload through the real webhook endpoint (same auth, same processing) so you can
          verify the pipeline before wiring up real GoHighLevel workflows.
        </p>

        <div className="flex flex-wrap items-end gap-2">
          <Select value={eventType} onValueChange={(v) => setEventType(v as GhlEventType)}>
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GHL_EVENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {EVENT_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleSendTest} disabled={isSending}>
            {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send Test Event
          </Button>
        </div>

        <div className="border-t border-border pt-4">
          <Button variant="outline" onClick={handleReprocess} disabled={isSyncing}>
            {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Reprocess Failed Events
          </Button>
        </div>

        {result ? <pre className="overflow-x-auto rounded-lg bg-surface-secondary/60 p-3 text-xs text-foreground">{result}</pre> : null}
      </CardContent>
    </Card>
  );
}
