'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { useHoverPill, usePrefersReducedMotion } from '@/lib/animate';
import { cn } from '@/lib/utils';
import { APP_BRANDING } from '@repo/shared/config';

const LINKS = [
  { href: '/features', label: 'Features' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/reports-overview', label: 'Reports' },
  { href: '/pricing', label: 'Pricing' },
];

export function LandingNavbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const prefersReduced = usePrefersReducedMotion();
  const { containerProps, pillRef } = useHoverPill<HTMLDivElement>();

  return (
    <header className="glass-surface sticky top-0 z-50">
      <nav aria-label="Main navigation" className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <Image src={APP_BRANDING.logoUrl} alt={APP_BRANDING.name} width={28} height={28} className="size-7 rounded-lg" />
          {APP_BRANDING.name}
        </Link>

        <div
          {...containerProps}
          className="relative hidden items-center gap-1 md:flex"
        >
          <span
            ref={pillRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 rounded-lg bg-muted/80 opacity-0"
          />
          {LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                data-pill=""
                className={cn(
                  'relative z-10 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                  isActive ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground rounded-xl px-3 py-1.5 text-[13px] font-medium transition-colors"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="btn-lit-edge bg-primary text-primary-foreground rounded-xl px-4 py-1.5 text-[13px] font-semibold transition-[filter,transform] hover:brightness-95 active:scale-[0.97]"
          >
            Get started free
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="text-foreground inline-flex size-10 items-center justify-center rounded-xl hover:bg-muted transition-colors"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { gridTemplateRows: '0fr', opacity: 0 }}
            animate={prefersReduced ? { opacity: 1 } : { gridTemplateRows: '1fr', opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { gridTemplateRows: '0fr', opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="border-border/60 grid overflow-hidden border-t md:hidden"
          >
            <div className="flex min-h-0 flex-col gap-1 px-4 py-4">
              {LINKS.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                      isActive ? 'bg-muted text-foreground font-semibold' : 'text-foreground hover:bg-muted/60'
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <div className="border-border/60 mt-2 flex items-center gap-2 border-t pt-3">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="border-border text-foreground flex-1 rounded-xl border px-3 py-2.5 text-center text-sm font-medium"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="bg-primary text-primary-foreground flex-1 rounded-xl px-3 py-2.5 text-center text-sm font-semibold"
                >
                  Get started free
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
