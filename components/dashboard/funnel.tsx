import { ArrowDown } from "lucide-react";
import { conversionRate, formatNumber, formatPercent } from "@/lib/metrics/calculations";

export interface FunnelStage {
  label: string;
  value: number;
}

interface FunnelProps {
  stages: FunnelStage[];
}

const MIN_WIDTH_PCT = 26;

/** Muted blue → dusty blue → sage → clay → deep blue (see app/globals.css --chart-1..5). */
const STAGE_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function widthForValue(value: number, max: number) {
  if (max <= 0) return MIN_WIDTH_PCT;
  return MIN_WIDTH_PCT + (value / max) * (100 - MIN_WIDTH_PCT);
}

/** Tapering band with smooth (not straight-edged) sides, clipped to a rounded container. */
function bandPath(topWidth: number, bottomWidth: number) {
  const topLeft = 50 - topWidth / 2;
  const topRight = 50 + topWidth / 2;
  const bottomLeft = 50 - bottomWidth / 2;
  const bottomRight = 50 + bottomWidth / 2;

  return [
    `M ${topLeft} 0`,
    `L ${topRight} 0`,
    `C ${topRight} 50 ${bottomRight} 50 ${bottomRight} 100`,
    `L ${bottomLeft} 100`,
    `C ${bottomLeft} 50 ${topLeft} 50 ${topLeft} 0`,
    "Z",
  ].join(" ");
}

export function Funnel({ stages }: FunnelProps) {
  const max = stages[0]?.value ?? 0;

  return (
    <div className="mx-auto w-full max-w-md">
      {stages.map((stage, i) => {
        const nextStage = stages[i + 1];
        const topWidth = widthForValue(stage.value, max);
        const bottomWidth = nextStage ? widthForValue(nextStage.value, max) : topWidth;
        const rate = nextStage ? conversionRate(nextStage.value, stage.value) : null;
        const color = STAGE_COLORS[i % STAGE_COLORS.length];
        const sheenId = `funnel-sheen-${i}`;

        return (
          <div key={stage.label}>
            <div className="relative h-24 overflow-hidden rounded-2xl shadow-soft">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                <defs>
                  <radialGradient id={sheenId} cx="28%" cy="18%" r="85%">
                    <stop offset="0%" stopColor="white" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="white" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <path d={bandPath(topWidth, bottomWidth)} fill={`hsl(${color})`} />
                <path d={bandPath(topWidth, bottomWidth)} fill={`url(#${sheenId})`} />
              </svg>
              <div className="relative z-10 flex h-full flex-col items-center justify-center text-center">
                <span className="text-2xl font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)]">
                  {formatNumber(stage.value)}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
                  {stage.label}
                </span>
              </div>
            </div>

            {nextStage ? (
              <div className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-muted-foreground">
                <ArrowDown className="h-3.5 w-3.5" />
                {formatPercent(rate)}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
