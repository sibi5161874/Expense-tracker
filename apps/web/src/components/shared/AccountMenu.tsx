"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useTheme } from "next-themes";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronsUpDown,
  Crown,
  LogOut,
  Moon,
  SlidersHorizontal,
  Sun,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export interface AccountMenuProps {
  email?: string | null;
  avatarUrl?: string | null;
  collapsed?: boolean;
  onSignOut: () => void;
  signOutLabel?: string;
}

export function AccountMenu({
  email,
  avatarUrl,
  collapsed = false,
  onSignOut,
  signOutLabel = "Sign out",
}: AccountMenuProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const reduce = Boolean(useReducedMotion());
  const [open, setOpen] = React.useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = React.useState(false);
  const [anchorRect, setAnchorRect] = React.useState<{
    left: number;
    bottom: number;
  } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const initials = email?.slice(0, 2).toUpperCase() ?? "??";

  const computeAnchorRect = React.useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return {
      left: collapsed ? rect.right + 10 : rect.left,
      bottom: window.innerHeight - rect.top + (collapsed ? -rect.height : 8),
    };
  }, [collapsed]);

  React.useEffect(() => {
    if (!open) return;

    const updateRect = () => {
      const next = computeAnchorRect();
      if (next) setAnchorRect(next);
    };

    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        setOpen(false);
        setConfirmingSignOut(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmingSignOut(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("resize", updateRect);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updateRect);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, computeAnchorRect]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) setAnchorRect(computeAnchorRect());
            return next;
          });
          setConfirmingSignOut(false);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={email ? `Account menu for ${email}` : "Account menu"}
        data-slot="account-menu-trigger"
        className={cn(
          "flex w-full cursor-pointer items-center gap-2.5 rounded-xl transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          collapsed
            ? "justify-center p-1 hover:bg-muted/70"
            : "bg-muted/35 px-2.5 py-2 hover:bg-muted/70"
        )}
      >
        <Avatar className="size-8.5 shrink-0 border border-border/70">
          {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>
        {!collapsed && (
          <>
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs font-medium text-foreground">
                {email ?? "Account"}
              </p>
              <p className="text-[11px] text-muted-foreground">Workspace</p>
            </div>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
          </>
        )}
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && anchorRect && (
              <motion.div
                ref={menuRef}
                role="menu"
                data-slot="account-menu"
                initial={
                  reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }
                }
                animate={
                  reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
                }
                exit={
                  reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }
                }
                transition={{ duration: 0.16, ease: EASE_OUT }}
                style={{
                  left: `${anchorRect.left}px`,
                  bottom: `${Math.max(12, anchorRect.bottom)}px`,
                  transformOrigin: collapsed ? "bottom left" : "bottom center",
                }}
                className="glass-surface-strong fixed z-50 w-60 rounded-2xl p-2 text-popover-foreground"
              >
                <div className="mb-1.5 flex items-center gap-2.5 border-b border-border/60 px-2 py-2">
                  <Avatar className="size-8 shrink-0 border border-border/60">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {email ?? "Signed in"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      KashMap Web
                    </p>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <Link
                    href="/settings?tab=profile"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
                  >
                    <User className="size-3.5 text-muted-foreground" />
                    <span>Profile</span>
                  </Link>
                  <Link
                    href="/settings?tab=preferences"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
                  >
                    <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                    <span>Preferences</span>
                  </Link>
                  <Link
                    href="/settings?tab=billing"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
                  >
                    <Crown className="size-3.5 text-muted-foreground" />
                    <span>Billing & Plan</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      setTheme(resolvedTheme === "dark" ? "light" : "dark")
                    }
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
                  >
                    <span className="flex items-center gap-2.5">
                      {resolvedTheme === "dark" ? (
                        <Sun className="size-3.5 text-muted-foreground" />
                      ) : (
                        <Moon className="size-3.5 text-muted-foreground" />
                      )}
                      <span>
                        {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
                      </span>
                    </span>
                  </button>
                </div>

                <div className="mt-1.5 border-t border-border/60 pt-1.5">
                  {!confirmingSignOut ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingSignOut(true)}
                      aria-label={signOutLabel}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                    >
                      <LogOut className="size-3.5" />
                      <span>{signOutLabel}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 px-1 py-1">
                      <button
                        type="button"
                        onClick={() => setConfirmingSignOut(false)}
                        className="flex-1 cursor-pointer rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSignOut();
                        }}
                        className="flex-1 cursor-pointer rounded-lg bg-destructive px-2 py-1.5 text-xs font-semibold text-white hover:bg-destructive/90"
                      >
                        Confirm
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
