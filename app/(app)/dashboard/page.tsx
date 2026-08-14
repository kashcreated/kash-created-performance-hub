import { redirect } from "next/navigation";
import { requireUser, getAccessibleClients } from "@/lib/auth/session";
import { EmptyState } from "@/components/shared/empty-state";
import { Building2 } from "lucide-react";

export default async function DashboardRedirectPage() {
  const user = await requireUser();
  if (user.role === "admin") redirect("/admin");

  const clients = await getAccessibleClients();
  const client = clients[0];

  if (!client) {
    return (
      <div className="p-8">
        <EmptyState
          icon={Building2}
          title="No client account assigned"
          description="Your login isn't linked to a client account yet. Ask your Kash Created contact to add you to a client."
        />
      </div>
    );
  }

  redirect(`/clients/${client.id}`);
}
