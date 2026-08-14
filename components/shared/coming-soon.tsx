import { Construction } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ComingSoonProps {
  title: string;
  description: string;
}

export function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
        <Construction className="h-6 w-6 text-muted-foreground" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2">
          <p className="text-base font-medium text-foreground">{title}</p>
          <Badge variant="warning">Coming Soon</Badge>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
