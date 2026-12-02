"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export interface AnimatedListProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Coordinates enter/exit list items with subtle blur + vertical glide
 * (GPU-only properties, capped stagger, reduced-motion safe).
 */
export function AnimatedList({ children, className }: AnimatedListProps) {
  return (
    <ul data-slot="animated-list" className={cn("space-y-2", className)}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </ul>
  );
}

export interface AnimatedListItemProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
}

export function AnimatedListItem({
  children,
  index = 0,
  className,
}: AnimatedListItemProps) {
  const reduce = Boolean(useReducedMotion());
  const delay = Math.min(index * 0.035, 0.24);

  return (
    <motion.li
      layout={!reduce}
      initial={
        reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(3px)" }
      }
      animate={
        reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }
      }
      exit={
        reduce ? { opacity: 0 } : { opacity: 0, y: -6, filter: "blur(3px)" }
      }
      transition={{ duration: 0.22, delay, ease: EASE_OUT }}
      className={cn(className)}
    >
      {children}
    </motion.li>
  );
}
