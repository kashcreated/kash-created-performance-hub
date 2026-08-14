import { ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";

export default function ClientNotFound() {
  return (
    <div className="p-8">
      <EmptyState
        icon={ShieldAlert}
        title="Client not found"
        description="This client doesn't exist, or you don't have access to it."
      />
    </div>
  );
}
