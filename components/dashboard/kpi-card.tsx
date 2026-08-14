import { TrendingUp, TrendingDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatPercent } from "@/lib/metrics/calculations";

export type KpiCardVariant = "neutral" | "blue" | "sage" | "peach" | "primary";

interface KpiCardProps {
  label: string;
  value: string;
  variant?: KpiCardVariant;
  size?: "default" | "lg";
  /** Fractional change vs. the prior comparable period, e.g. 0.124 for +12.4%. Omit if not available. */
  change?: number | null;
  /** Small supporting line under the metric, e.g. "vs. prior 30 days" */
  context?: string;
  className?: string;
}

const VARIANT_SURFACE: Record<KpiCardVariant, string> = {
  neutral: "bg-card",
  blue: "gradient-blue",
  sage: "gradient-sage",
  peach: "gradient-peach",
  primary: "gradient-primary border-transparent",
};

export function KpiCard({ label, value, variant = "neutral", size = "default", change, context, className }: KpiCardProps) {
  const isLight = variant === "primary"; // white-on-saturated text for the deep-gradient hero variant
  const isLg = size === "lg";

  return (
    <Card
      className={cn(
        VARIANT_SURFACE[variant],
        isLg ? "p-6" : "p-5",
        "relative overflow-hidden",
        className
      )}
    >
      <p
        className={cn(
          "text-xs font-medium uppercase tracking-wide",
          isLight ? "text-primary-foreground/75" : "text-muted-foreground"
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "mt-2 font-semibold tracking-tight",
          isLg ? "text-4xl" : "text-2xl",
          isLight ? "text-primary-foreground" : "text-foreground"
        )}
      >
        {value}
      </p>

      {change !== undefined && change !== null ? (
        <div
          className={cn(
            "mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
            isLight
              ? "bg-white/15 text-primary-foreground"
              : change >= 0
                ? "bg-success/12 text-success"
                : "bg-danger/12 text-danger"
          )}
        >
          {change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {formatPercent(Math.abs(change), 1)}
        </div>
      ) : null}

      {context ? (
        <p className={cn("mt-2 text-xs", isLight ? "text-primary-foreground/65" : "text-muted-foreground")}>
          {context}
        </p>
      ) : null}
    </Card>
  );
}
