"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type PointerEvent,
  type RefObject,
} from "react";

export interface SpringOptions {
  stiffness?: number;
  damping?: number;
  mass?: number;
}

export interface Timing {
  duration: number;
  easing: string;
}

const SAMPLES = 48;
const SETTLED = Math.log(1000);

function supportsLinearEasing(): boolean {
  return (
    typeof CSS === "undefined" ||
    CSS.supports("transition-timing-function", "linear(0, 1)")
  );
}

/**
 * Generates a sampled CSS `linear(...)` spring easing + duration for WAAPI
 * and CSS transitions without pulling in an extra animation runtime.
 */
export function springTiming({
  stiffness = 100,
  damping = 10,
  mass = 1,
}: SpringOptions = {}): Timing {
  const natural = Math.sqrt(stiffness / mass);
  const ratio = Math.min(damping / (2 * Math.sqrt(stiffness * mass)), 1);
  const decay = ratio * natural;
  const seconds = SETTLED / decay;

  if (!supportsLinearEasing()) {
    return { duration: Math.round(seconds * 1000), easing: "ease-out" };
  }

  const damped = natural * Math.sqrt(1 - ratio * ratio);
  const position = (t: number) =>
    ratio < 1
      ? 1 -
        Math.exp(-decay * t) *
          (Math.cos(damped * t) + (decay / damped) * Math.sin(damped * t))
      : 1 - Math.exp(-natural * t) * (1 + natural * t);

  const points = Array.from({ length: SAMPLES + 1 }, (_, i) =>
    i === SAMPLES ? "1" : position((i / SAMPLES) * seconds).toFixed(4)
  );
  return {
    duration: Math.round(seconds * 1000),
    easing: `linear(${points.join(",")})`,
  };
}

export function bounceTiming(seconds: number, bounce: number): Timing {
  const ratio = 1 - bounce;
  const natural = SETTLED / (ratio * seconds);
  return springTiming({
    stiffness: natural * natural,
    damping: 2 * ratio * natural,
  });
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

export function useInView(
  ref: RefObject<Element | null>,
  { amount = 0, once = false }: { amount?: number; once?: boolean } = {}
): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { threshold: amount }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, amount, once]);

  return inView;
}

/**
 * Tracks the computed border radius of an element so inner overlays/rings
 * stay concentric with the host button.
 */
export function useElementRadius(
  ref: RefObject<HTMLElement | null>,
  fallback = 12
): number {
  const [radius, setRadius] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const read = () => {
      const parsed = parseFloat(getComputedStyle(el).borderTopLeftRadius);
      if (!Number.isNaN(parsed)) setRadius(parsed);
    };

    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return radius;
}

const PILL_SLIDE =
  "transform 260ms cubic-bezier(0.23, 1, 0.32, 1), width 260ms cubic-bezier(0.23, 1, 0.32, 1), height 260ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease";
const PILL_FADE = "opacity 160ms ease";

/**
 * Avara-style sliding hover pill for nav bars, tab lists, and action toolbars.
 * Marks child targets with `data-pill` inside a `containerProps` host that holds
 * a `<span ref={pillRef} aria-hidden className="pointer-events-none absolute ... opacity-0" />`.
 */
export function useHoverPill<C extends HTMLElement = HTMLElement>() {
  const pillRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);

  const show = (item: HTMLElement) => {
    const pill = pillRef.current;
    if (!pill) return;

    pill.style.transition =
      shown.current && !prefersReducedMotion() ? PILL_SLIDE : PILL_FADE;

    const host = pill.offsetParent as HTMLElement | null;
    let x = item.offsetLeft;
    let y = item.offsetTop;

    if (host && item.offsetParent !== host) {
      const a = item.getBoundingClientRect();
      const b = host.getBoundingClientRect();
      x = a.left - b.left - host.clientLeft + host.scrollLeft;
      y = a.top - b.top - host.clientTop + host.scrollTop;
    }

    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.width = `${item.offsetWidth}px`;
    pill.style.height = `${item.offsetHeight}px`;
    pill.style.opacity = "1";
    shown.current = true;
  };

  const hide = useCallback(() => {
    const pill = pillRef.current;
    if (!pill) return;
    pill.style.transition = PILL_FADE;
    pill.style.opacity = "0";
    shown.current = false;
  }, []);

  const itemAt = (target: EventTarget, group: HTMLElement): HTMLElement | null => {
    const item = (target as Element).closest<HTMLElement>("[data-pill]");
    return item && item.closest("[data-pill-group]") === group ? item : null;
  };

  const containerProps = {
    "data-pill-group": "",
    onPointerOver: (e: PointerEvent<C>) => {
      if (e.pointerType === "touch") return;
      const item = itemAt(e.target, e.currentTarget);
      if (item) show(item);
    },
    onPointerLeave: hide,
    onFocus: (e: FocusEvent<C>) => {
      const item = itemAt(e.target, e.currentTarget);
      if (item && e.target.matches(":focus-visible")) show(item);
    },
    onBlur: (e: FocusEvent<C>) => {
      if (!e.currentTarget.contains(e.relatedTarget)) hide();
    },
  };

  return { containerProps, pillRef, hide };
}
