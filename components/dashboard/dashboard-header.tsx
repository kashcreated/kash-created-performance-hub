interface DashboardHeaderProps {
  greeting: string;
  subtitle: string;
  action?: React.ReactNode;
}

/** Spacious, minimal header for the two overview dashboards (client + admin). */
export function DashboardHeader({ greeting, subtitle, action }: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-5 px-6 py-8 md:flex-row md:items-end md:justify-between md:px-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{greeting}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
