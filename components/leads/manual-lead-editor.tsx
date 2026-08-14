"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PencilLine } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  updateLeadStatusManually,
  scheduleAppointmentManually,
  recordSaleManually,
} from "@/app/(app)/settings/actions";
import type { LeadStatus } from "@/lib/types/database.types";

const STATUS_OPTIONS: LeadStatus[] = ["new", "contacted", "qualified", "appointment", "closed", "lost"];

interface ManualLeadEditorProps {
  clientId: string;
  leadId: string;
  currentStatus: LeadStatus;
}

/**
 * Manual lifecycle tracking (Step 6 of the integration architecture): the
 * only way to update a lead for clients with no CRM connected, and always
 * available as an override regardless of source. Goes through the exact
 * same shared normalize.ts service any CRM webhook uses.
 */
export function ManualLeadEditor({ clientId, leadId, currentStatus }: ManualLeadEditorProps) {
  const router = useRouter();
  const [status, setStatus] = useState<LeadStatus>(currentStatus);
  const [appointmentTime, setAppointmentTime] = useState("");
  const [revenue, setRevenue] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    setIsPending(true);
    try {
      if (status === "appointment") {
        if (!appointmentTime) throw new Error("Choose a date/time for the appointment");
        await scheduleAppointmentManually(clientId, leadId, new Date(appointmentTime).toISOString());
      } else if (status === "closed") {
        await recordSaleManually(clientId, leadId, "won", revenue ? Number(revenue) : 0);
      } else if (status === "lost") {
        await recordSaleManually(clientId, leadId, "lost");
      } else {
        await updateLeadStatusManually(clientId, leadId, status);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update lead");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PencilLine className="h-4 w-4" />
          Update Lead
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Manual updates are recorded in the lead&rsquo;s journey just like CRM-driven ones. If this client later
          connects a CRM, it can take over as the automated source of updates.
        </p>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as LeadStatus)}>
            <SelectTrigger>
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

        {status === "appointment" ? (
          <div className="space-y-1.5">
            <Label htmlFor="appointmentTime">Appointment date &amp; time</Label>
            <Input
              id="appointmentTime"
              type="datetime-local"
              value={appointmentTime}
              onChange={(e) => setAppointmentTime(e.target.value)}
            />
          </div>
        ) : null}

        {status === "closed" ? (
          <div className="space-y-1.5">
            <Label htmlFor="revenue">Revenue</Label>
            <Input
              id="revenue"
              type="number"
              min="0"
              step="0.01"
              value={revenue}
              onChange={(e) => setRevenue(e.target.value)}
              placeholder="0.00"
            />
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <Button onClick={handleSave} disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save
        </Button>
      </CardContent>
    </Card>
  );
}
