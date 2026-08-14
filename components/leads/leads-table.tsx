import Link from "next/link";
import { format } from "date-fns";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { LeadStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Users } from "lucide-react";
import type { LeadListItem } from "@/lib/data/leads";

interface LeadsTableProps {
  clientId: string;
  leads: LeadListItem[];
}

export function LeadsTable({ clientId, leads }: LeadsTableProps) {
  if (leads.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No leads match these filters"
        description="Try adjusting your search or filters, or check back once new leads come in."
      />
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Phone</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Campaign</TableHead>
          <TableHead>Ad</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Created</TableHead>
          <TableHead>Last Updated</TableHead>
          <TableHead>Appointment</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {leads.map((lead) => (
          <TableRow key={lead.id} className="cursor-pointer">
            <TableCell className="font-medium">
              <Link href={`/clients/${clientId}/leads/${lead.id}`} className="block hover:text-primary">
                {lead.firstName} {lead.lastName ?? ""}
              </Link>
            </TableCell>
            <TableCell className="text-muted-foreground">{lead.phone ?? "—"}</TableCell>
            <TableCell className="text-muted-foreground">{lead.email ?? "—"}</TableCell>
            <TableCell className="text-muted-foreground">{lead.source ?? "—"}</TableCell>
            <TableCell className="text-muted-foreground">{lead.campaignName ?? "—"}</TableCell>
            <TableCell className="text-muted-foreground">{lead.adName ?? "—"}</TableCell>
            <TableCell>
              <LeadStatusBadge status={lead.status} />
            </TableCell>
            <TableCell className="text-muted-foreground">{format(new Date(lead.createdAt), "MMM d, yyyy")}</TableCell>
            <TableCell className="text-muted-foreground">{format(new Date(lead.updatedAt), "MMM d, yyyy")}</TableCell>
            <TableCell className="text-muted-foreground">
              {lead.appointmentAt ? format(new Date(lead.appointmentAt), "MMM d, h:mm a") : "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
