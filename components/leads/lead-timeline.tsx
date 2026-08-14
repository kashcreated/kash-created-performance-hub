import { format } from "date-fns";
import { cn } from "@/lib/utils";
import type { LeadStatus } from "@/lib/types/database.types";

interface TimelineEntry {
  previousStatus: LeadStatus | null;
  newStatus: LeadStatus;
  changedAt: string;
}

const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Lead Created",
  contacted: "Contacted",
  qualified: "Qualified",
  appointment: "Appointment Scheduled",
  closed: "Closed — Won",
  lost: "Marked Lost",
};

export function LeadTimeline({ history }: { history: TimelineEntry[] }) {
  if (history.length === 0) {
    return <p className="text-sm text-muted-foreground">No status history recorded yet.</p>;
  }

  return (
    <ol className="space-y-0">
      {history.map((entry, i) => {
        const isLast = i === history.length - 1;
        return (
          <li key={`${entry.newStatus}-${entry.changedAt}`} className="relative flex gap-3 pb-6 last:pb-0">
            {!isLast ? (
              <span className="absolute left-[5px] top-3 h-full w-px bg-border" aria-hidden />
            ) : null}
            <span
              className={cn(
                "z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                isLast ? "bg-primary" : "bg-muted-foreground/50"
              )}
            />
            <div>
              <p className="text-sm font-medium text-foreground">{STATUS_LABEL[entry.newStatus]}</p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(entry.changedAt), "MMM d, yyyy 'at' h:mm a")}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
