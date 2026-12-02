"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type ToggleGroupVariant = "default" | "outline" | "ghost" | "segmented";
export type ToggleGroupSize = "sm" | "md" | "lg";

interface ToggleGroupContextValue {
  type: "single" | "multiple";
  value: string | string[];
  onToggle: (itemValue: string) => void;
  variant: ToggleGroupVariant;
  size: ToggleGroupSize;
  disabled: boolean;
  layoutId: string;
}

const ToggleGroupContext = React.createContext<ToggleGroupContextValue | null>(
  null
);

export interface ToggleGroupProps {
  type?: "single" | "multiple";
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  variant?: ToggleGroupVariant;
  size?: ToggleGroupSize;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<ToggleGroupSize, string> = {
  sm: "h-8 px-2.5 text-xs",
  md: "h-9 px-3 text-sm",
  lg: "h-10 px-4 text-sm",
};

export function ToggleGroup({
  type = "single",
  value: controlledValue,
  defaultValue,
  onValueChange,
  variant = "segmented",
  size = "md",
  disabled = false,
  className,
  children,
}: ToggleGroupProps) {
  const generatedId = React.useId();
  const [internalValue, setInternalValue] = React.useState<string | string[]>(
    defaultValue ?? (type === "single" ? "" : [])
  );

  const value = controlledValue ?? internalValue;

  const onToggle = React.useCallback(
    (itemValue: string) => {
      if (disabled) return;

      let next: string | string[];
      if (type === "single") {
        next = itemValue;
      } else {
        const list = Array.isArray(value) ? value : [];
        next = list.includes(itemValue)
          ? list.filter((v) => v !== itemValue)
          : [...list, itemValue];
      }

      if (controlledValue === undefined) setInternalValue(next);
      onValueChange?.(next);
    },
    [type, value, disabled, controlledValue, onValueChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const buttons = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>(
        'button[data-slot="toggle-group-item"]:not(:disabled)'
      )
    );
    if (!buttons.length) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;

    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextButton = buttons[(index + delta + buttons.length) % buttons.length];
    nextButton.focus();
    if (type === "single" && nextButton.dataset.value) {
      onToggle(nextButton.dataset.value);
    }
  };

  return (
    <ToggleGroupContext.Provider
      value={{
        type,
        value,
        onToggle,
        variant,
        size,
        disabled,
        layoutId: `toggle-pill-${generatedId}`,
      }}
    >
      <div
        role={type === "single" ? "radiogroup" : "group"}
        data-slot="toggle-group"
        data-variant={variant}
        onKeyDown={handleKeyDown}
        className={cn(
          "inline-flex items-center gap-1 rounded-2xl p-1",
          variant === "segmented" && "bg-(--tbl-well) border border-border/60",
          variant === "outline" && "border border-border bg-background",
          variant === "default" && "bg-muted/50",
          variant === "ghost" && "bg-transparent p-0",
          className
        )}
      >
        {children}
      </div>
    </ToggleGroupContext.Provider>
  );
}

export interface ToggleGroupItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

export function ToggleGroupItem({
  value,
  disabled: itemDisabled,
  className,
  children,
  ...props
}: ToggleGroupItemProps) {
  const ctx = React.useContext(ToggleGroupContext);
  const reduce = Boolean(useReducedMotion());
  if (!ctx) {
    throw new Error("ToggleGroupItem must be used inside ToggleGroup");
  }

  const isSelected = Array.isArray(ctx.value)
    ? ctx.value.includes(value)
    : ctx.value === value;
  const isDisabled = ctx.disabled || Boolean(itemDisabled);

  return (
    <button
      type="button"
      role={ctx.type === "single" ? "radio" : undefined}
      aria-checked={ctx.type === "single" ? isSelected : undefined}
      aria-pressed={ctx.type === "multiple" ? isSelected : undefined}
      disabled={isDisabled}
      data-slot="toggle-group-item"
      data-state={isSelected ? "on" : "off"}
      data-value={value}
      onClick={() => ctx.onToggle(value)}
      className={cn(
        "relative inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl font-medium whitespace-nowrap select-none transition-[color,background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        SIZE_CLASSES[ctx.size],
        ctx.variant === "segmented" &&
          (isSelected
            ? "text-foreground font-semibold"
            : "text-muted-foreground hover:text-foreground"),
        ctx.variant !== "segmented" &&
          (isSelected
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"),
        className
      )}
      {...props}
    >
      {ctx.variant === "segmented" && isSelected && (
        <motion.span
          layoutId={ctx.layoutId}
          transition={
            reduce
              ? { duration: 0 }
              : { type: "spring", stiffness: 460, damping: 36 }
          }
          className="absolute inset-0 rounded-xl bg-card ring-1 ring-foreground/[0.08]"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </button>
  );
}
