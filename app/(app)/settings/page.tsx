import { requireAdmin } from "@/lib/auth/session";
import { PageHeader } from "@/components/shared/page-header";
import { ComingSoon } from "@/components/shared/coming-soon";

export default async function SettingsPage() {
  await requireAdmin();

  return (
    <div>
      <PageHeader title="Settings" description="Manage client accounts and integrations" />
      <div className="p-6 md:p-8">
        <ComingSoon
          title="Client & integration management"
          description="Creating client accounts, inviting client users, and managing integrations will be added after the core reporting phases are complete."
        />
      </div>
    </div>
  );
}
