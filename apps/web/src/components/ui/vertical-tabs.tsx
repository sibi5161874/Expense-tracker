"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface VerticalTabItem {
  id: string;
  label: string;
  description?: string;
  icon?: LucideIcon;
  content: React.ReactNode;
}

export interface VerticalTabsProps {
  tabs: VerticalTabItem[];
  value?: string;
  defaultActiveId?: string;
  onValueChange?: (id: string) => void;
  orientation?: "vertical" | "horizontal";
  variant?: "soft" | "segmented" | "underline" | "glass";
  className?: string;
  listClassName?: string;
  panelClassName?: string;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function VerticalTabs({
  tabs,
  value: controlledValue,
  defaultActiveId,
  onValueChange,
  orientation = "vertical",
  variant = "soft",
  className,
  listClassName,
  panelClassName,
}: VerticalTabsProps) {
  const layoutId = React.useId();
  const reduce = Boolean(useReducedMotion());
  const [internalId, setInternalId] = React.useState(
    defaultActiveId ?? tabs[0]?.id ?? ""
  );

  const activeId = controlledValue ?? internalId;
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  const selectTab = (id: string) => {
    if (controlledValue === undefined) setInternalId(id);
    onValueChange?.(id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const prevKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
    const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
    if (e.key !== prevKey && e.key !== nextKey) return;

    e.preventDefault();
    const index = tabs.findIndex((t) => t.id === activeId);
    if (index === -1) return;
    const delta = e.key === nextKey ? 1 : -1;
    const nextTab = tabs[(index + delta + tabs.length) % tabs.length];
    if (nextTab) selectTab(nextTab.id);
  };

  return (
    <div
      data-slot="vertical-tabs"
      data-orientation={orientation}
      className={cn(
        "flex gap-6",
        orientation === "vertical"
          ? "flex-col md:flex-row md:items-start"
          : "flex-col",
        className
      )}
    >
      <div
        role="tablist"
        aria-orientation={orientation}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex shrink-0 gap-1",
          orientation === "vertical"
            ? "w-full flex-row overflow-x-auto md:w-56 md:flex-col"
            : "flex-row flex-wrap",
          variant === "segmented" &&
            "rounded-2xl border border-border/60 bg-(--tbl-well) p-1.5",
          variant === "glass" && "glass-surface rounded-2xl p-1.5",
          variant === "underline" &&
            (orientation === "vertical"
              ? "border-r border-border pr-3"
              : "border-b border-border pb-2"),
          listClassName
        )}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTab?.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(tab.id)}
              className={cn(
                "relative flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-[color,background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground font-medium"
              )}
            >
              {active && (
                <motion.span
                  layoutId={`vtabs-pill-${layoutId}`}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 450, damping: 35 }
                  }
                  className={cn(
                    "absolute inset-0 rounded-xl",
                    variant === "soft" && "bg-primary/10 border border-primary/20",
                    variant === "segmented" &&
                      "bg-card ring-1 ring-foreground/[0.08]",
                    variant === "glass" && "bg-card/90 ring-1 ring-border",
                    variant === "underline" && "bg-muted/70"
                  )}
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                {Icon && (
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                )}
                <span className="truncate">{tab.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        className={cn("min-w-0 flex-1", panelClassName)}
      >
        <AnimatePresence mode="wait" initial={false}>
          {activeTab && (
            <motion.div
              key={activeTab.id}
              initial={
                reduce
                  ? { opacity: 0 }
                  : { opacity: 0, y: 6, filter: "blur(2px)" }
              }
              animate={
                reduce
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, filter: "blur(0px)" }
              }
              exit={
                reduce
                  ? { opacity: 0 }
                  : { opacity: 0, y: -4, filter: "blur(2px)" }
              }
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
              {activeTab.content}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
