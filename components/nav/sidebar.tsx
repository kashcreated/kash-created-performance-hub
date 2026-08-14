"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Megaphone,
  Image as ImageIcon,
  ListChecks,
  Building2,
  Settings,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./sign-out-button";
import { ClientSelector } from "./client-selector";
import type { UserRole } from "@/lib/types/database.types";

interface NavUser {
  fullName: string | null;
  email: string;
  role: UserRole;
}

interface SidebarProps {
  user: NavUser;
  activeClientId: string | null;
  clients: { id: string; name: string }[];
}

export function Sidebar({ user, activeClientId, clients }: SidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const clientBase = activeClientId ? `/clients/${activeClientId}` : null;

  const primaryNav = [
    {
      label: "Overview",
      href: user.role === "admin" ? "/admin" : clientBase ?? "/dashboard",
      icon: LayoutDashboard,
    },
    { label: "Leads", href: clientBase ? `${clientBase}/leads` : "/leads", icon: Users },
    { label: "Advertising", href: clientBase ? `${clientBase}/advertising` : "/advertising", icon: Megaphone },
    { label: "Creatives", href: clientBase ? `${clientBase}/creatives` : "/creatives", icon: ImageIcon },
    { label: "Follow-Up", href: clientBase ? `${clientBase}/follow-up` : "/follow-up", icon: ListChecks },
  ];

  const adminNav = [
    { label: "All Clients", href: "/admin", icon: Building2 },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function navLinkClasses(active: boolean) {
    return cn(
      "flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all duration-200",
      active
        ? "bg-white/15 text-sidebar-foreground shadow-sm"
        : "text-sidebar-foreground/65 hover:bg-white/10 hover:text-sidebar-foreground"
    );
  }

  const navContent = (
    <>
      <div className="flex items-center gap-2.5 px-4 py-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          KC
        </div>
        <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">Performance Hub</span>
      </div>

      {user.role === "admin" ? (
        <div className="px-3 pb-4">
          <ClientSelector clients={clients} activeClientId={activeClientId} />
        </div>
      ) : null}

      <nav className="flex-1 space-y-1 px-3">
        {primaryNav.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={navLinkClasses(isActive(item.href))}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        ))}

        {user.role === "admin" ? (
          <div className="mt-6 space-y-1">
            <p className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
              Admin
            </p>
            {adminNav.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={navLinkClasses(isActive(item.href))}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </div>
        ) : null}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-full px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-medium text-sidebar-foreground">
            {(user.fullName || user.email).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-sidebar-foreground">{user.fullName || "User"}</p>
            <p className="truncate text-xs text-sidebar-foreground/55">{user.email}</p>
          </div>
        </div>
        <SignOutButton />
      </div>
    </>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between bg-sidebar px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground">
            KC
          </div>
          <span className="text-sm font-semibold text-sidebar-foreground">Performance Hub</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-full p-2 text-sidebar-foreground/80 hover:bg-white/10 hover:text-sidebar-foreground"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile slide-over */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-primary-dark/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-sidebar">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-full p-1.5 text-sidebar-foreground/70 hover:bg-white/10 hover:text-sidebar-foreground"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </div>
        </div>
      ) : null}

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar md:flex">{navContent}</aside>
    </>
  );
}
