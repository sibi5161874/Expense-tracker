"use client";

import * as React from "react";
import { animate, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AnimatedNumberProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  value: number;
  /** Formatter for the interpolated number. Defaults to Indian locale string. */
  format?: (value: number) => string;
  /** Duration in seconds for each transition. */
  duration?: number;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/**
 * Smoothly interpolates numeric KPI values using `framer-motion` while
 * preserving `font-mono tabular-nums` and respecting `prefers-reduced-motion`.
 */
export function AnimatedNumber({
  value,
  format = (n) => Math.round(n).toLocaleString("en-IN"),
  duration = 0.55,
  className,
  ...props
}: AnimatedNumberProps) {
  const reduce = Boolean(useReducedMotion());
  const [display, setDisplay] = React.useState(value);
  const currentRef = React.useRef(value);

  React.useEffect(() => {
    if (reduce) {
      currentRef.current = value;
      return;
    }

    const from = currentRef.current;
    if (from === value) return;

    const controls = animate(from, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplay(latest);
      },
      onComplete: () => {
        currentRef.current = value;
        setDisplay(value);
      },
    });

    return () => controls.stop();
  }, [value, duration, reduce]);

  const shownValue = reduce ? value : display;

  return (
    <span
      data-slot="animated-number"
      className={cn("font-mono tabular-nums", className)}
      {...props}
    >
      {format(shownValue)}
    </span>
  );
}
