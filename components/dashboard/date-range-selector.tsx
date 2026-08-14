"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DATE_RANGE_PRESETS, type DateRangePreset } from "@/lib/utils/date-range";
import { cn } from "@/lib/utils";

interface DateRangeSelectorProps {
  activePreset: DateRangePreset;
  startDate: string;
  endDate: string;
}

export function DateRangeSelector({ activePreset, startDate, endDate }: DateRangeSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showCustom, setShowCustom] = useState(activePreset === "custom");
  const [customStart, setCustomStart] = useState(startDate);
  const [customEnd, setCustomEnd] = useState(endDate);

  function applyPreset(preset: DateRangePreset) {
    if (preset === "custom") {
      setShowCustom(true);
      return;
    }
    setShowCustom(false);
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", preset);
    params.delete("start");
    params.delete("end");
    router.push(`${pathname}?${params.toString()}`);
  }

  function applyCustomRange() {
    if (!customStart || !customEnd) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", "custom");
    params.set("start", customStart);
    params.set("end", customEnd);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Calendar className="h-4 w-4 text-muted-foreground" />
      {DATE_RANGE_PRESETS.map((preset) => (
        <Button
          key={preset.value}
          size="sm"
          variant={activePreset === preset.value ? "default" : "outline"}
          onClick={() => applyPreset(preset.value)}
          className={cn(activePreset !== preset.value && "text-muted-foreground")}
        >
          {preset.label}
        </Button>
      ))}

      {showCustom ? (
        <div className="flex items-center gap-2 rounded-md border border-border bg-card p-1.5">
          <Input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="h-8 w-[9.5rem] text-xs"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="h-8 w-[9.5rem] text-xs"
          />
          <Button size="sm" onClick={applyCustomRange}>
            Apply
          </Button>
        </div>
      ) : null}
    </div>
  );
}
