import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  subDays,
  subMonths,
  format,
} from "date-fns";

export type DateRangePreset = "last_7_days" | "last_30_days" | "this_month" | "last_month" | "custom";

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  preset: DateRangePreset;
}

const DATE_FORMAT = "yyyy-MM-dd";

export const DATE_RANGE_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "custom", label: "Custom Range" },
];

/**
 * Resolves a preset (or explicit start/end query params) into a concrete
 * date range. Server Components call this directly against searchParams —
 * the URL is the single source of truth for the selected range, so the
 * range survives refreshes and is shareable/bookmarkable.
 */
export function resolveDateRange(searchParams: {
  range?: string;
  start?: string;
  end?: string;
}): DateRange {
  const preset = (searchParams.range as DateRangePreset) || "last_30_days";
  const now = new Date();

  if (preset === "custom" && searchParams.start && searchParams.end) {
    return { startDate: searchParams.start, endDate: searchParams.end, preset: "custom" };
  }

  switch (preset) {
    case "last_7_days":
      return {
        startDate: format(startOfDay(subDays(now, 6)), DATE_FORMAT),
        endDate: format(endOfDay(now), DATE_FORMAT),
        preset,
      };
    case "this_month":
      return {
        startDate: format(startOfMonth(now), DATE_FORMAT),
        endDate: format(endOfDay(now), DATE_FORMAT),
        preset,
      };
    case "last_month": {
      const lastMonth = subMonths(now, 1);
      return {
        startDate: format(startOfMonth(lastMonth), DATE_FORMAT),
        endDate: format(endOfMonth(lastMonth), DATE_FORMAT),
        preset,
      };
    }
    case "last_30_days":
    default:
      return {
        startDate: format(startOfDay(subDays(now, 29)), DATE_FORMAT),
        endDate: format(endOfDay(now), DATE_FORMAT),
        preset: "last_30_days",
      };
  }
}

export function formatDateRangeLabel(range: DateRange): string {
  if (range.startDate === range.endDate) return range.startDate;
  return `${range.startDate} – ${range.endDate}`;
}

/**
 * The immediately-preceding period of equal length — e.g. for "last 30
 * days" this returns the 30 days before that. Used to power the KPI cards'
 * optional percentage-change indicator by calling the existing metrics
 * functions a second time; it does not introduce any new query logic.
 */
export function getPriorPeriod(range: Pick<DateRange, "startDate" | "endDate">): {
  startDate: string;
  endDate: string;
} {
  const start = new Date(`${range.startDate}T00:00:00.000Z`);
  const end = new Date(`${range.endDate}T00:00:00.000Z`);
  const durationMs = end.getTime() - start.getTime();

  const priorEnd = new Date(start.getTime() - 24 * 60 * 60 * 1000);
  const priorStart = new Date(priorEnd.getTime() - durationMs);

  return { startDate: format(priorStart, DATE_FORMAT), endDate: format(priorEnd, DATE_FORMAT) };
}
