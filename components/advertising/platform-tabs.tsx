"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PLATFORMS = [
  { value: "all", label: "All Platforms" },
  { value: "meta", label: "Meta" },
  { value: "google", label: "Google" },
];

export function PlatformTabs({ active }: { active: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function select(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("platform");
    else params.set("platform", value);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="inline-flex rounded-md border border-border bg-secondary/30 p-1">
      {PLATFORMS.map((platform) => (
        <Button
          key={platform.value}
          size="sm"
          variant="ghost"
          onClick={() => select(platform.value)}
          className={cn(
            "rounded-sm",
            active === platform.value
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {platform.label}
        </Button>
      ))}
    </div>
  );
}
