import { Badge, type badgeVariants } from "@/components/ui/badge";
import type { VariantProps } from "class-variance-authority";
import type { AppointmentStatus, LeadStatus, SaleStatus } from "@/lib/types/database.types";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/* New → soft blue · Contacted → muted slate · Qualified → sage ·
   Appointment → peach/clay · Closed → deep blue · Lost → muted neutral */
const LEAD_STATUS_CONFIG: Record<LeadStatus, { label: string; variant: BadgeVariant }> = {
  new: { label: "New", variant: "soft-blue" },
  contacted: { label: "Contacted", variant: "slate" },
  qualified: { label: "Qualified", variant: "sage" },
  appointment: { label: "Appointment", variant: "peach" },
  closed: { label: "Closed", variant: "deep-blue" },
  lost: { label: "Lost", variant: "neutral" },
};

const APPOINTMENT_STATUS_CONFIG: Record<AppointmentStatus, { label: string; variant: BadgeVariant }> = {
  scheduled: { label: "Scheduled", variant: "soft-blue" },
  completed: { label: "Completed", variant: "sage" },
  no_show: { label: "No Show", variant: "destructive" },
  canceled: { label: "Canceled", variant: "neutral" },
  rescheduled: { label: "Rescheduled", variant: "peach" },
};

const SALE_STATUS_CONFIG: Record<SaleStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: "Pending", variant: "peach" },
  won: { label: "Won", variant: "deep-blue" },
  refunded: { label: "Refunded", variant: "neutral" },
  lost: { label: "Lost", variant: "destructive" },
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const config = LEAD_STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const config = APPOINTMENT_STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  const config = SALE_STATUS_CONFIG[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
