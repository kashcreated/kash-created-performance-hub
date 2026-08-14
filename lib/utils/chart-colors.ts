/**
 * Controlled data-visualization palette: muted blue → dusty blue → sage →
 * clay → deep blue (values defined once in app/globals.css as --chart-1..5).
 *
 * Not consumed by any chart yet — no chart library is wired into the app
 * (see components/dashboard/funnel.tsx for the one custom data
 * visualization that exists today, which reads these same CSS variables
 * directly). This exists so a future Recharts/etc. series has a ready,
 * on-brand palette instead of inventing one.
 */
export const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
] as const;

export function chartColor(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length]!;
}
