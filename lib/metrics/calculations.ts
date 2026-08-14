/**
 * Single source of truth for every derived reporting metric. Every formula
 * here is safe-guarded against divide-by-zero (returns null, not NaN or
 * Infinity) — components decide how to render null (usually "—").
 */

function safeDivide(numerator: number, denominator: number): number | null {
  if (!denominator) return null;
  return numerator / denominator;
}

/** Fractional change from `prior` to `current`, e.g. 0.124 for +12.4%. Null if there's no prior-period baseline to compare against. */
export function percentChange(current: number, prior: number): number | null {
  return safeDivide(current - prior, prior);
}

export function costPerLead(spend: number, leads: number) {
  return safeDivide(spend, leads);
}

export function costPerQualifiedLead(spend: number, qualifiedLeads: number) {
  return safeDivide(spend, qualifiedLeads);
}

export function costPerAppointment(spend: number, appointments: number) {
  return safeDivide(spend, appointments);
}

export function costPerAcquisition(spend: number, customers: number) {
  return safeDivide(spend, customers);
}

export function returnOnAdSpend(revenue: number, spend: number) {
  return safeDivide(revenue, spend);
}

export function leadQualityRate(qualifiedLeads: number, totalLeads: number) {
  return safeDivide(qualifiedLeads, totalLeads);
}

/**
 * Click-through rate and cost-per-click, derived from summed clicks/impressions/spend.
 * Deliberately NOT averaging Meta's own per-day ctr/cpc values — a rate
 * metric doesn't sum meaningfully across a date range (Meta doesn't
 * aggregate it for you either), so period totals are recomputed from the
 * summed raw counts instead. Per-day rows still store Meta's own reported
 * ctr/cpc verbatim (see ad_daily_metrics) for cases that want the exact
 * platform-reported single-day figure.
 */
export function clickThroughRate(clicks: number, impressions: number) {
  return safeDivide(clicks, impressions);
}

export function costPerClick(spend: number, clicks: number) {
  return safeDivide(spend, clicks);
}

export function conversionRate(nextStageCount: number, previousStageCount: number) {
  return safeDivide(nextStageCount, previousStageCount);
}

export function formatCurrency(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(
    value
  );
}

export function formatCurrencyPrecise(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(
    value
  );
}

export function formatPercent(value: number | null | undefined, fractionDigits = 0) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatMultiplier(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value.toFixed(2)}x`;
}
