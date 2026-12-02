"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeftRight,
  Calculator,
  CornerDownLeft,
  FileBarChart,
  Landmark,
  LayoutDashboard,
  Moon,
  PieChart,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Target,
  TrendingUp,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { REPORTS } from "@/lib/reportsRegistry";
import { isReportEnabled } from "@repo/shared/logic";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  label: string;
  group: "Pages" | "Assets" | "Reports" | "Settings & Config" | "Actions";
  keywords?: string;
  icon: LucideIcon;
  shortcut?: string;
  onSelect: () => void;
}

const ASSET_ITEMS: { tab: string; label: string }[] = [
  { tab: "fd", label: "Fixed Deposits" },
  { tab: "gold", label: "Gold" },
  { tab: "loans", label: "Loans & Liabilities" },
  { tab: "epf", label: "EPF" },
  { tab: "nps", label: "NPS" },
  { tab: "ssy", label: "SSY" },
  { tab: "sgb", label: "SGB" },
  { tab: "ulip", label: "ULIP" },
  { tab: "realestate", label: "Real Estate" },
  { tab: "ppf", label: "PPF" },
  { tab: "rd", label: "Recurring Deposits" },
  { tab: "nsc", label: "NSC" },
  { tab: "vehicles", label: "Vehicles" },
  { tab: "crypto", label: "Crypto" },
];

export const COMMAND_PALETTE_OPEN_EVENT = "kashmap:open-command-palette";

export function openCommandPalette(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(COMMAND_PALETTE_OPEN_EVENT));
  }
}

export function CommandPaletteTrigger({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={openCommandPalette}
        aria-label="Open command palette (Ctrl+K)"
        title="Search & jump (Ctrl+K)"
        className={cn(
          "flex size-10 cursor-pointer items-center justify-center rounded-xl text-sidebar-foreground/70 transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] hover:bg-muted/80 hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          className
        )}
      >
        <Search className="size-4.5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openCommandPalette}
      data-slot="command-palette-trigger"
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border/70 bg-(--tbl-well) px-3 py-2 text-xs text-muted-foreground transition-[background-color,border-color,color,transform] duration-150 ease-[var(--ease-out)] hover:border-border hover:bg-muted/70 hover:text-foreground active:scale-[0.99] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      <span className="flex items-center gap-2 truncate">
        <Search className="size-3.5 shrink-0" />
        <span className="truncate">Quick jump…</span>
      </span>
      <kbd className="rounded-md border border-border/80 bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
        Ctrl K
      </kbd>
    </button>
  );
}

/**
 * Global Ctrl+K / Cmd+K command palette.
 * Opens and closes instantaneously (zero animation on keyboard-initiated toggle
 * per emil-design-eng), wrapped in KashMap's strong liquid-glass dialog surface.
 */
export function CommandPalette() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setActiveIndex(0);
          }
          return next;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };

    const onOpenEvent = () => {
      setQuery("");
      setActiveIndex(0);
      setOpen(true);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(COMMAND_PALETTE_OPEN_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(COMMAND_PALETTE_OPEN_EVENT, onOpenEvent);
    };
  }, []);

  React.useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const navigate = React.useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  const items = React.useMemo<CommandItem[]>(() => {
    const pages: CommandItem[] = [
      { id: "p-dashboard", label: "Dashboard", group: "Pages", icon: LayoutDashboard, keywords: "home overview net worth", onSelect: () => navigate("/dashboard") },
      { id: "p-transactions", label: "Transactions", group: "Pages", icon: ArrowLeftRight, keywords: "expenses income ledger", onSelect: () => navigate("/transactions") },
      { id: "p-investments", label: "Investments", group: "Pages", icon: TrendingUp, keywords: "trades stocks mutual funds", onSelect: () => navigate("/investments") },
      { id: "p-portfolio", label: "Portfolio", group: "Pages", icon: PieChart, keywords: "holdings heatmap xirr", onSelect: () => navigate("/portfolio") },
      { id: "p-calculators", label: "Calculators", group: "Pages", icon: Calculator, keywords: "sip fire emi step up", onSelect: () => navigate("/calculators") },
      { id: "p-goals", label: "Goals", group: "Pages", icon: Target, keywords: "targets savings", onSelect: () => navigate("/goals") },
      { id: "p-cashbook", label: "Cashbook", group: "Pages", icon: Users, keywords: "iou lending borrowing contacts", onSelect: () => navigate("/cashbook") },
      { id: "p-insurance", label: "Insurance", group: "Pages", icon: ShieldCheck, keywords: "term health policy", onSelect: () => navigate("/insurance") },
      { id: "p-reports-hub", label: "Reports Hub", group: "Pages", icon: FileBarChart, keywords: "tax ca audit", onSelect: () => navigate("/reports") },
      { id: "p-overall-report", label: "Combined Overall Report", group: "Pages", icon: FileBarChart, keywords: "summary consolidated", onSelect: () => navigate("/reports/overall") },
    ];

    const assets: CommandItem[] = ASSET_ITEMS.map((a) => ({
      id: `a-${a.tab}`,
      label: `Assets · ${a.label}`,
      group: "Assets",
      icon: Landmark,
      keywords: `assets ${a.label} ${a.tab}`,
      onSelect: () => navigate(`/assets?tab=${a.tab}`),
    }));

    const reports: CommandItem[] = REPORTS.filter((r) => isReportEnabled(r.slug)).map((r) => ({
      id: `r-${r.slug}`,
      label: r.title,
      group: "Reports",
      icon: FileBarChart,
      keywords: `report ${r.category} ${r.slug}`,
      onSelect: () => navigate(`/reports/${r.slug}`),
    }));

    const settings: CommandItem[] = [
      { id: "c-accounts", label: "Config · Accounts", group: "Settings & Config", icon: Wallet, onSelect: () => navigate("/config?tab=accounts") },
      { id: "c-categories", label: "Config · Categories", group: "Settings & Config", icon: SlidersHorizontal, onSelect: () => navigate("/config?tab=categories") },
      { id: "c-budgets", label: "Config · Budgets", group: "Settings & Config", icon: SlidersHorizontal, onSelect: () => navigate("/config?tab=budgets") },
      { id: "c-recurring", label: "Config · Recurring", group: "Settings & Config", icon: SlidersHorizontal, onSelect: () => navigate("/config?tab=recurring") },
      { id: "c-ai", label: "Config · AI Bot (Groq)", group: "Settings & Config", icon: SlidersHorizontal, onSelect: () => navigate("/config?tab=ai") },
      { id: "s-profile", label: "Settings · Profile", group: "Settings & Config", icon: Settings, onSelect: () => navigate("/settings?tab=profile") },
      { id: "s-billing", label: "Settings · Billing", group: "Settings & Config", icon: Settings, onSelect: () => navigate("/settings?tab=billing") },
      { id: "s-preferences", label: "Settings · Preferences", group: "Settings & Config", icon: Settings, onSelect: () => navigate("/settings?tab=preferences") },
      { id: "s-data", label: "Settings · Data & Privacy", group: "Settings & Config", icon: Settings, onSelect: () => navigate("/settings?tab=data") },
    ];

    const actions: CommandItem[] = [
      {
        id: "act-theme",
        label: resolvedTheme === "dark" ? "Switch to Warm Paper Light Mode" : "Switch to AMOLED Dark Mode",
        group: "Actions",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        keywords: "theme dark light appearance",
        onSelect: () => {
          setTheme(resolvedTheme === "dark" ? "light" : "dark");
          setOpen(false);
        },
      },
    ];

    return [...pages, ...actions, ...assets, ...reports, ...settings];
  }, [navigate, resolvedTheme, setTheme]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.keywords?.toLowerCase().includes(q)
    );
  }, [items, query]);

  const clampedIndex = filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1);

  const grouped = React.useMemo(() => {
    const map = new Map<CommandItem["group"], { item: CommandItem; flatIndex: number }[]>();
    filtered.forEach((item, idx) => {
      const list = map.get(item.group) ?? [];
      list.push({ item, flatIndex: idx });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filtered.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter" && clampedIndex >= 0) {
      e.preventDefault();
      filtered[clampedIndex]?.onSelect();
    }
  };

  React.useEffect(() => {
    if (!open || clampedIndex < 0) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${clampedIndex}"]`
    );
    activeEl?.scrollIntoView?.({ block: "nearest" });
  }, [open, clampedIndex]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      data-slot="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[14vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="glass-surface-strong w-full max-w-xl overflow-hidden rounded-2xl text-popover-foreground">
        <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to a page, asset class, report, or action…"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div
          ref={listRef}
          className="max-h-[52vh] overflow-y-auto p-2 space-y-3"
        >
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No matching pages or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            grouped.map(([groupName, entries]) => (
              <div key={groupName} className="space-y-1">
                <p className="px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {groupName}
                </p>
                {entries.map(({ item, flatIndex }) => {
                  const Icon = item.icon;
                  const active = flatIndex === clampedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cmd-index={flatIndex}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => item.onSelect()}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors",
                        active
                          ? "bg-primary/10 text-primary font-medium"
                          : "text-foreground hover:bg-muted/70"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-primary" : "text-muted-foreground"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {active && (
                        <CornerDownLeft className="size-3.5 shrink-0 text-primary/80" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Navigate with ↑↓ · Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
