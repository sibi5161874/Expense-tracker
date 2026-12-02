"use client";

import * as React from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";
import {
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  Download,
  Loader2,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EASE_OUT_FAST = [0.23, 1, 0.32, 1] as const;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const CREEP_EASE = [0.25, 0.6, 0.35, 1] as const;

/* -------------------------------------------------------------------------- */
/* 1. AsyncButton                                                             */
/* -------------------------------------------------------------------------- */

type AsyncButtonState = "idle" | "loading" | "success" | "error";

export interface AsyncButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  action?: () => Promise<void>;
  loadingDelay?: number;
  successDuration?: number;
  errorDuration?: number;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  variant?: "primary" | "outline" | "secondary";
}

function AsyncSwap({
  children,
  reduceMotion,
}: {
  children: React.ReactNode;
  reduceMotion: boolean;
}) {
  return (
    <motion.span
      initial={
        reduceMotion
          ? { opacity: 0 }
          : { opacity: 0, filter: "blur(2px)", y: 4 }
      }
      animate={
        reduceMotion ? { opacity: 1 } : { opacity: 1, filter: "blur(0px)", y: 0 }
      }
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.12, ease: EASE_OUT_FAST } }
          : {
              opacity: 0,
              filter: "blur(2px)",
              y: -4,
              transition: { duration: 0.12, ease: EASE_OUT_FAST },
            }
      }
      transition={{ duration: 0.18, ease: EASE_OUT_FAST }}
      className="inline-flex items-center justify-center gap-1.5"
    >
      {children}
    </motion.span>
  );
}

export const AsyncButton = React.forwardRef<HTMLButtonElement, AsyncButtonProps>(
  (
    {
      children,
      className,
      action,
      loadingDelay = 200,
      successDuration = 1500,
      errorDuration = 1800,
      loadingLabel,
      successLabel = "Saved",
      errorLabel = "Failed",
      variant = "primary",
      disabled,
      onClick,
      type = "button",
      ...props
    },
    ref
  ) => {
    const [state, setState] = React.useState<AsyncButtonState>("idle");
    const [showSpinner, setShowSpinner] = React.useState(false);
    const reduceMotion = Boolean(useReducedMotion());
    const generation = React.useRef(0);
    const timers = React.useRef<number[]>([]);

    const clearTimers = React.useCallback(() => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    }, []);

    React.useEffect(() => {
      return () => {
        generation.current += 1;
        clearTimers();
      };
    }, [clearTimers]);

    const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || !action || disabled || state !== "idle") {
        return;
      }

      const gen = ++generation.current;
      clearTimers();
      setState("loading");
      setShowSpinner(loadingDelay <= 0);

      if (loadingDelay > 0) {
        const delayId = window.setTimeout(() => {
          if (generation.current === gen) setShowSpinner(true);
        }, loadingDelay);
        timers.current.push(delayId);
      }

      try {
        await action();
        if (generation.current !== gen) return;
        clearTimers();
        setShowSpinner(false);
        setState("success");
        const resetId = window.setTimeout(() => {
          if (generation.current === gen) setState("idle");
        }, successDuration);
        timers.current.push(resetId);
      } catch {
        if (generation.current !== gen) return;
        clearTimers();
        setShowSpinner(false);
        setState("error");
        const resetId = window.setTimeout(() => {
          if (generation.current === gen) setState("idle");
        }, errorDuration);
        timers.current.push(resetId);
      }
    };

    const variantClass =
      variant === "primary"
        ? "bg-primary text-primary-foreground btn-lit-edge hover:bg-primary/90"
        : variant === "secondary"
          ? "bg-secondary text-secondary-foreground hover:bg-muted"
          : "border border-border bg-background text-foreground hover:bg-muted/80";

    return (
      <button
        ref={ref}
        type={type}
        disabled={Boolean(disabled) || state !== "idle"}
        onClick={handleClick}
        aria-busy={state === "loading"}
        data-slot="async-button"
        data-state={state}
        className={cn(
          "relative inline-flex h-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl px-4 text-sm font-medium transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=idle]:disabled:opacity-50",
          variantClass,
          state === "error" && "bg-destructive text-white",
          className
        )}
        {...props}
      >
        <AnimatePresence mode="wait" initial={false}>
          {state === "loading" && showSpinner ? (
            <AsyncSwap key="loading" reduceMotion={reduceMotion}>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              {loadingLabel && <span>{loadingLabel}</span>}
            </AsyncSwap>
          ) : state === "success" ? (
            <AsyncSwap key="success" reduceMotion={reduceMotion}>
              <Check className="size-4" strokeWidth={2.5} />
              <span>{successLabel}</span>
            </AsyncSwap>
          ) : state === "error" ? (
            <AsyncSwap key="error" reduceMotion={reduceMotion}>
              <CircleAlert className="size-4" />
              <span>{errorLabel}</span>
            </AsyncSwap>
          ) : (
            <AsyncSwap key="idle" reduceMotion={reduceMotion}>
              {children}
            </AsyncSwap>
          )}
        </AnimatePresence>
      </button>
    );
  }
);
AsyncButton.displayName = "AsyncButton";

/* -------------------------------------------------------------------------- */
/* 2. HoldToConfirm                                                           */
/* -------------------------------------------------------------------------- */

type HoldState = "idle" | "holding" | "pending" | "done";

export interface HoldToConfirmProps {
  action?: () => Promise<void> | void;
  label?: string;
  hintLabel?: string;
  pendingLabel?: string;
  doneLabel?: string;
  errorLabel?: string;
  holdDuration?: number;
  resetAfter?: number;
  disabled?: boolean;
  className?: string;
}

function TrashLidIcon({ lid }: { lid: MotionValue<number> }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-4 shrink-0 overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      <motion.g style={{ rotate: lid, originX: 0, originY: 1 }}>
        <path
          d="M2 4.5h12"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M6 4.5V3.25c0-.41.34-.75.75-.75h2.5c.41 0 .75.34.75.75V4.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </motion.g>
      <path
        d="M3.5 6.5l.6 6.6c.07.77.71 1.4 1.49 1.4h4.82c.78 0 1.42-.63 1.49-1.4l.6-6.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.75 8.5v3.5M9.25 8.5v3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Asymmetric hold-to-confirm destructive action (2s or configurable linear hold
 * fill, 200ms ease-out snapback on premature release).
 */
export function HoldToConfirm({
  action,
  label = "Hold to delete",
  hintLabel = "Keep holding",
  pendingLabel = "Deleting…",
  doneLabel = "Deleted",
  errorLabel = "Could not delete",
  holdDuration = 1400,
  resetAfter = 1400,
  disabled = false,
  className,
}: HoldToConfirmProps) {
  const [state, setState] = React.useState<HoldState>("idle");
  const [note, setNote] = React.useState<"hint" | "error" | null>(null);
  const reduce = Boolean(useReducedMotion());
  const progress = useMotionValue(0);
  const shut = useMotionValue(0);
  const lid = useTransform<number, number>(
    [progress, shut],
    ([p, s]) => -34 * p * (1 - s)
  );
  const run = React.useRef<AnimationPlaybackControls | null>(null);
  const timer = React.useRef<number | undefined>(undefined);
  const mounted = React.useRef(true);

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      run.current?.stop();
      window.clearTimeout(timer.current);
    };
  }, []);

  const showNote = (kind: "hint" | "error") => {
    setNote(kind);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => mounted.current && setNote(null),
      1500
    );
  };

  const finish = async () => {
    run.current = null;
    setNote(null);
    await animate(shut, 1, {
      duration: reduce ? 0 : 0.16,
      ease: [0.55, 0, 1, 0.45],
    });
    if (!mounted.current) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(12);
    }
    setState("pending");
    try {
      await action?.();
      if (!mounted.current) return;
      setState("done");
      if (resetAfter !== undefined) {
        timer.current = window.setTimeout(() => {
          if (!mounted.current) return;
          setState("idle");
          animate(progress, 0, { duration: 0.25, ease: EASE_OUT });
        }, resetAfter);
      }
    } catch {
      if (!mounted.current) return;
      setState("idle");
      animate(progress, 0, { duration: 0.25, ease: EASE_OUT });
      showNote("error");
    }
  };

  const start = () => {
    if (disabled || (state !== "idle" && state !== "holding")) return;
    setState("holding");
    setNote(null);
    shut.set(0);
    run.current?.stop();
    const remaining = holdDuration * (1 - progress.get());
    run.current = animate(progress, 1, {
      duration: reduce ? 0.05 : remaining / 1000,
      ease: "linear",
      onComplete: () => {
        if (mounted.current) void finish();
      },
    });
  };

  const release = () => {
    if (state !== "holding" || !run.current) return;
    run.current.stop();
    run.current = null;
    if (progress.get() < 0.75) showNote("hint");
    setState("idle");
    animate(progress, 0, { duration: reduce ? 0 : 0.2, ease: EASE_OUT_FAST });
  };

  const displayLabel =
    state === "pending"
      ? pendingLabel
      : state === "done"
        ? doneLabel
        : note === "hint"
          ? hintLabel
          : note === "error"
            ? errorLabel
            : label;

  return (
    <button
      type="button"
      disabled={disabled || state === "pending" || state === "done"}
      onPointerDown={start}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") release();
      }}
      data-slot="hold-to-confirm"
      data-state={state}
      className={cn(
        "relative inline-flex h-10 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-sm font-medium text-destructive select-none transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-destructive/30 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
    >
      <motion.span
        aria-hidden="true"
        style={{ scaleX: progress }}
        className="pointer-events-none absolute inset-0 origin-left bg-destructive/22"
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        {state === "pending" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : state === "done" ? (
          <Check className="size-4" strokeWidth={2.5} />
        ) : (
          <TrashLidIcon lid={lid} />
        )}
        <span>{displayLabel}</span>
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. SplitButton                                                             */
/* -------------------------------------------------------------------------- */

export interface SplitOption {
  value: string;
  label: string;
  description?: string;
  icon?: LucideIcon;
}

export interface SplitButtonProps {
  options: SplitOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onAction?: (value: string) => void | Promise<void>;
  menuLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function SplitButton({
  options,
  value: controlled,
  defaultValue,
  onValueChange,
  onAction,
  menuLabel = "More options",
  disabled = false,
  className,
}: SplitButtonProps) {
  const reduce = Boolean(useReducedMotion());
  const [own, setOwn] = React.useState(defaultValue ?? options[0]?.value);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<"idle" | "running" | "done">("idle");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const root = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const items = React.useRef<(HTMLButtonElement | null)[]>([]);
  const timer = React.useRef<number | undefined>(undefined);
  const mounted = React.useRef(true);
  const menuId = React.useId();

  const value = controlled ?? own;
  const current = options.find((o) => o.value === value) ?? options[0];
  const Icon = current?.icon;

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  React.useEffect(() => {
    if (open) items.current[activeIndex]?.focus({ preventScroll: true });
  }, [open, activeIndex]);

  const openMenu = () => {
    setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };

  const choose = (next: string) => {
    if (controlled === undefined) setOwn(next);
    onValueChange?.(next);
    close();
  };

  const run = async () => {
    if (!current || busy === "running") return;
    setBusy("running");
    try {
      await onAction?.(current.value);
      if (!mounted.current) return;
      setBusy("done");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(
        () => mounted.current && setBusy("idle"),
        1400
      );
    } catch {
      if (mounted.current) setBusy("idle");
    }
  };

  const onMenuKey = (event: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (event.key === "ArrowDown") {
      setActiveIndex((i) => (i >= last ? 0 : i + 1));
    } else if (event.key === "ArrowUp") {
      setActiveIndex((i) => (i <= 0 ? last : i - 1));
    } else if (event.key === "Home") {
      setActiveIndex(0);
    } else if (event.key === "End") {
      setActiveIndex(last);
    } else if (event.key === "Escape") {
      close();
    } else if (event.key === "Tab") {
      close(false);
    } else {
      return;
    }
    event.preventDefault();
  };

  return (
    <div
      ref={root}
      data-slot="split-button"
      className={cn(
        "relative inline-flex h-10 rounded-xl text-sm font-medium",
        disabled && "pointer-events-none opacity-50",
        className
      )}
    >
      <button
        type="button"
        disabled={disabled || busy === "running"}
        onClick={() => void run()}
        className="inline-flex h-full cursor-pointer items-center gap-2 rounded-l-xl bg-primary px-3.5 text-primary-foreground btn-lit-edge transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-primary/90 active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/50"
      >
        {busy === "running" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : busy === "done" ? (
          <Check className="size-4" strokeWidth={2.5} />
        ) : (
          Icon && <Icon className="size-4" />
        )}
        <span>{current?.label}</span>
      </button>

      <span
        aria-hidden="true"
        className="w-px bg-primary-foreground/20"
      />

      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={menuLabel}
        onClick={() => (open ? close(false) : openMenu())}
        className="inline-flex h-full cursor-pointer items-center justify-center rounded-r-xl bg-primary px-2.5 text-primary-foreground btn-lit-edge transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-primary/90 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/50"
      >
        <ChevronDown
          className={cn(
            "size-4 transition-transform duration-150 ease-[var(--ease-out)]",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            onKeyDown={onMenuKey}
            initial={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: -4 }
            }
            animate={
              reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reduce
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: -2 }
            }
            transition={{ duration: 0.15, ease: EASE_OUT_FAST }}
            style={{ transformOrigin: "top right" }}
            className="glass-surface-strong absolute top-[calc(100%+6px)] right-0 z-50 min-w-56 rounded-2xl p-1.5 text-popover-foreground"
          >
            {options.map((opt, idx) => {
              const OptIcon = opt.icon;
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    items.current[idx] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => choose(opt.value)}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:bg-muted",
                    selected
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-foreground hover:bg-muted/70"
                  )}
                >
                  {OptIcon && <OptIcon className="mt-0.5 size-4 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate leading-tight">{opt.label}</p>
                    {opt.description && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {opt.description}
                      </p>
                    )}
                  </div>
                  {selected && (
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. InteractiveButton (progress fill export/import action)                  */
/* -------------------------------------------------------------------------- */

type InteractiveButtonState = "idle" | "loading" | "success";

export interface InteractiveButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  action?: (progress: (value: number) => void) => Promise<void>;
  loadingLabel?: string;
  successLabel?: string;
  successDuration?: number;
  icon?: LucideIcon;
}

export const InteractiveButton = React.forwardRef<
  HTMLButtonElement,
  InteractiveButtonProps
>(
  (
    {
      action,
      loadingLabel = "Processing",
      successLabel = "Complete",
      successDuration = 1600,
      icon: IdleIcon = Download,
      children = "Download",
      className,
      disabled,
      onClick,
      ...props
    },
    ref
  ) => {
    const [state, setState] = React.useState<InteractiveButtonState>("idle");
    const [percent, setPercent] = React.useState<number | null>(null);
    const reduceMotion = Boolean(useReducedMotion());
    const fill = useMotionValue(0);
    const fillAnimation = React.useRef<AnimationPlaybackControls | null>(null);
    const generation = React.useRef(0);
    const timer = React.useRef<number | undefined>(undefined);

    const moveFill = React.useCallback(
      (to: number, duration: number, ease: readonly number[] = EASE_OUT) => {
        fillAnimation.current?.stop();
        fillAnimation.current = animate(fill, to, {
          duration: reduceMotion ? 0 : duration,
          ease: [...ease] as [number, number, number, number],
        });
        return fillAnimation.current;
      },
      [fill, reduceMotion]
    );

    React.useEffect(() => {
      return () => {
        generation.current += 1;
        window.clearTimeout(timer.current);
        fillAnimation.current?.stop();
      };
    }, []);

    const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || !action || disabled || state !== "idle") {
        return;
      }

      const gen = ++generation.current;
      let determinate = false;
      fill.set(0);
      setPercent(null);
      setState("loading");
      moveFill(0.9, 3.2, CREEP_EASE);

      const report = (value: number) => {
        if (generation.current !== gen) return;
        const clamped = Math.min(1, Math.max(0, value));
        determinate = true;
        setPercent(Math.round(clamped * 100));
        moveFill(clamped, 0.3);
      };

      try {
        await action(report);
        if (generation.current !== gen) return;
        if (determinate) setPercent(100);
        await moveFill(1, 0.28);
        if (generation.current !== gen) return;
        setState("success");
        timer.current = window.setTimeout(() => {
          if (generation.current !== gen) return;
          setState("idle");
          moveFill(0, 0.2);
        }, successDuration);
      } catch {
        if (generation.current !== gen) return;
        setState("idle");
        moveFill(0, 0.2);
      }
    };

    return (
      <button
        ref={ref}
        type="button"
        disabled={Boolean(disabled) || state !== "idle"}
        onClick={handleClick}
        aria-busy={state === "loading"}
        data-slot="interactive-button"
        data-state={state}
        className={cn(
          "group relative inline-flex h-10 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-muted/70 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=idle]:disabled:opacity-50",
          className
        )}
        {...props}
      >
        <motion.span
          aria-hidden="true"
          style={{ scaleX: fill }}
          className="pointer-events-none absolute inset-0 origin-left bg-primary/15"
        />
        <span className="relative z-10 inline-flex items-center gap-2">
          {state === "loading" ? (
            <>
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>{loadingLabel}</span>
              {percent !== null && (
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {percent}%
                </span>
              )}
            </>
          ) : state === "success" ? (
            <>
              <Check className="size-4 text-success" strokeWidth={2.5} />
              <span>{successLabel}</span>
            </>
          ) : (
            <>
              <IdleIcon className="size-4 transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-y-0.5" />
              <span>{children}</span>
            </>
          )}
        </span>
      </button>
    );
  }
);
InteractiveButton.displayName = "InteractiveButton";

/* -------------------------------------------------------------------------- */
/* 5. PaymentButton (Razorpay / checkout inline feedback)                     */
/* -------------------------------------------------------------------------- */

type PaymentButtonState = "idle" | "processing" | "paid" | "failed";

export interface PaymentButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  amount?: string;
  label?: string;
  action?: () => Promise<void>;
  processingLabel?: string;
  paidLabel?: string;
  failedLabel?: string;
  failedDuration?: number;
  resetAfter?: number;
}

export const PaymentButton = React.forwardRef<
  HTMLButtonElement,
  PaymentButtonProps
>(
  (
    {
      amount,
      label = "Pay",
      action,
      processingLabel = "Processing…",
      paidLabel = "Paid",
      failedLabel = "Payment failed",
      failedDuration = 1800,
      resetAfter,
      className,
      disabled,
      onClick,
      ...props
    },
    ref
  ) => {
    const [state, setState] = React.useState<PaymentButtonState>("idle");
    const reduceMotion = Boolean(useReducedMotion());
    const generation = React.useRef(0);
    const timer = React.useRef<number | undefined>(undefined);

    React.useEffect(() => {
      return () => {
        generation.current += 1;
        window.clearTimeout(timer.current);
      };
    }, []);

    const settle = (
      gen: number,
      next: PaymentButtonState,
      after?: number
    ) => {
      setState(next);
      if (after === undefined) return;
      timer.current = window.setTimeout(() => {
        if (generation.current === gen) setState("idle");
      }, after);
    };

    const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (event.defaultPrevented || !action || disabled || state !== "idle") {
        return;
      }

      const gen = ++generation.current;
      setState("processing");
      try {
        await action();
        if (generation.current === gen) settle(gen, "paid", resetAfter);
      } catch {
        if (generation.current === gen) settle(gen, "failed", failedDuration);
      }
    };

    return (
      <button
        ref={ref}
        type="button"
        disabled={Boolean(disabled) || state !== "idle"}
        onClick={handleClick}
        aria-busy={state === "processing"}
        data-slot="payment-button"
        data-state={state}
        className={cn(
          "relative inline-flex h-11 cursor-pointer items-center justify-center overflow-hidden rounded-xl px-5 text-sm font-semibold transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=idle]:disabled:opacity-50",
          state === "failed"
            ? "bg-destructive text-white"
            : state === "paid"
              ? "bg-success text-success-foreground"
              : "bg-primary text-primary-foreground btn-lit-edge hover:bg-primary/90",
          className
        )}
        {...props}
      >
        <AnimatePresence mode="wait" initial={false}>
          {state === "processing" ? (
            <AsyncSwap key="processing" reduceMotion={reduceMotion}>
              <Loader2 className="size-4 animate-spin" />
              <span>{processingLabel}</span>
            </AsyncSwap>
          ) : state === "paid" ? (
            <AsyncSwap key="paid" reduceMotion={reduceMotion}>
              <Check className="size-4" strokeWidth={2.5} />
              <span>{paidLabel}</span>
            </AsyncSwap>
          ) : state === "failed" ? (
            <AsyncSwap key="failed" reduceMotion={reduceMotion}>
              <X className="size-4" />
              <span>{failedLabel}</span>
            </AsyncSwap>
          ) : (
            <AsyncSwap key="idle" reduceMotion={reduceMotion}>
              <span>{amount ? `${label} ${amount}` : label}</span>
            </AsyncSwap>
          )}
        </AnimatePresence>
      </button>
    );
  }
);
PaymentButton.displayName = "PaymentButton";

/* -------------------------------------------------------------------------- */
/* 6. CopyButton & CopyField                                                  */
/* -------------------------------------------------------------------------- */

export interface CopyButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  label?: string;
  copiedLabel?: string;
  resetAfter?: number;
  variant?: "soft" | "outline" | "ghost";
  iconOnly?: boolean;
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied!",
  resetAfter = 1800,
  variant = "outline",
  iconOnly = false,
  className,
  onClick,
  ...props
}: CopyButtonProps) {
  const [status, setStatus] = React.useState<"idle" | "copied" | "error">("idle");
  const timer = React.useRef<number | undefined>(undefined);

  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    let ok = true;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      ok = false;
    }
    setStatus(ok ? "copied" : "error");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), resetAfter);
  };

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      data-slot="copy-button"
      data-state={status}
      aria-label={iconOnly ? (status === "copied" ? copiedLabel : label) : undefined}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        iconOnly ? "size-8" : "h-8 px-3",
        variant === "outline" &&
          "border border-border bg-background text-foreground hover:bg-muted/80",
        variant === "soft" &&
          "bg-muted/60 text-foreground hover:bg-muted",
        variant === "ghost" &&
          "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        status === "copied" && "text-success border-success/40",
        className
      )}
      {...props}
    >
      {status === "copied" ? (
        <Check className="size-3.5 text-success" strokeWidth={2.5} />
      ) : status === "error" ? (
        <X className="size-3.5 text-destructive" />
      ) : (
        <Copy className="size-3.5" />
      )}
      {!iconOnly && (
        <span>
          {status === "copied"
            ? copiedLabel
            : status === "error"
              ? "Failed"
              : label}
        </span>
      )}
    </button>
  );
}

export function CopyField({
  value,
  displayValue,
  className,
}: {
  value: string;
  displayValue?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2",
        className
      )}
    >
      <span className="truncate font-mono text-xs text-foreground">
        {displayValue ?? value}
      </span>
      <CopyButton value={value} variant="ghost" iconOnly />
    </div>
  );
}
