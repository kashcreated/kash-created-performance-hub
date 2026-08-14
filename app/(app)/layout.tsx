import { requireUser, getAccessibleClients } from "@/lib/auth/session";
import { getActiveClient } from "@/lib/auth/active-client";
import { Sidebar } from "@/components/nav/sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [clients, activeClient] = await Promise.all([getAccessibleClients(), getActiveClient()]);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar
        user={{ fullName: user.fullName, email: user.email, role: user.role }}
        activeClientId={activeClient?.id ?? null}
        clients={clients}
      />
      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  );
}
