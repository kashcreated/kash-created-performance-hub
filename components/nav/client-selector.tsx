"use client";

import { useState } from "react";
import { ChevronsUpDown, Check, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setActiveClientAction } from "@/lib/auth/active-client";
import { cn } from "@/lib/utils";

interface ClientOption {
  id: string;
  name: string;
}

interface ClientSelectorProps {
  clients: ClientOption[];
  activeClientId: string | null;
}

export function ClientSelector({ clients, activeClientId }: ClientSelectorProps) {
  const [isPending, setIsPending] = useState(false);
  const activeClient = clients.find((c) => c.id === activeClientId);

  if (clients.length === 0) return null;

  function handleSelect(clientId: string) {
    if (clientId === activeClientId) return;
    setIsPending(true);
    void setActiveClientAction(clientId);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          className="flex w-full items-center justify-between gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-sm text-sidebar-foreground transition-colors duration-200 hover:bg-white/15 disabled:opacity-60"
        >
          <span className="truncate">{activeClient?.name ?? "Select client"}</span>
          {isPending ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sidebar-foreground/70" />
          ) : (
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-sidebar-foreground/70" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 w-[--radix-dropdown-menu-trigger-width] overflow-y-auto">
        <DropdownMenuLabel>Switch client</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {clients.map((client) => (
          <DropdownMenuItem
            key={client.id}
            onSelect={() => handleSelect(client.id)}
            className="justify-between"
          >
            <span className="truncate">{client.name}</span>
            {client.id === activeClientId ? <Check className="h-4 w-4 text-primary" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
