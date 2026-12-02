"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  type ComponentType,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Command,
  Copy,
  Download,
  ExternalLink,
  FileBarChart,
  Landmark,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  UploadCloud,
  Wallet,
  X,
  type LucideProps,
} from "lucide-react";
import { prefersReducedMotion } from "@/lib/animate";
import { cn } from "@/lib/utils";

const SOFT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const move = (x: string, y = "0") => `translate(${x}, ${y})`;

interface Preset {
  duration: number;
  frames: Keyframe[];
}

const PRESETS = {
  nudgeRight: {
    duration: 500,
    frames: [
      { transform: move("0") },
      { transform: move("18%") },
      { transform: move("0") },
    ],
  },
  nudgeLeft: {
    duration: 500,
    frames: [
      { transform: move("0") },
      { transform: move("-18%") },
      { transform: move("0") },
    ],
  },
  nudgeUp: {
    duration: 500,
    frames: [
      { transform: move("0") },
      { transform: move("0", "-18%") },
      { transform: move("0") },
    ],
  },
  nudgeDown: {
    duration: 500,
    frames: [
      { transform: move("0") },
      { transform: move("0", "18%") },
      { transform: move("0") },
    ],
  },
  float: {
    duration: 560,
    frames: [
      { transform: move("0") },
      { transform: move("12%", "-12%") },
      { transform: move("0") },
    ],
  },
  spin: {
    duration: 650,
    frames: [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
  },
  spinSlow: {
    duration: 900,
    frames: [{ transform: "rotate(0deg)" }, { transform: "rotate(180deg)" }],
  },
  wiggle: {
    duration: 620,
    frames: [0, -14, 12, -8, 4, 0].map((deg) => ({
      transform: `rotate(${deg}deg)`,
    })),
  },
  shake: {
    duration: 480,
    frames: [0, -9, 9, -6, 6, 0].map((x) => ({ transform: move(`${x}%`) })),
  },
  pop: {
    duration: 480,
    frames: [
      { transform: "scale(1)" },
      { transform: "scale(0.84)" },
      { transform: "scale(1.16)" },
      { transform: "scale(1)" },
    ],
  },
  pulse: {
    duration: 520,
    frames: [
      { transform: "scale(1)" },
      { transform: "scale(1.14)" },
      { transform: "scale(1)" },
    ],
  },
  bounce: {
    duration: 600,
    frames: [0, -18, 0, -8, 0].map((y) => ({ transform: move("0", `${y}%`) })),
  },
  tiltUp: {
    duration: 550,
    frames: [
      { transform: "rotate(0deg) translateY(0)" },
      { transform: "rotate(-12deg) translateY(-10%)" },
      { transform: "rotate(6deg) translateY(0)" },
      { transform: "rotate(0deg) translateY(0)" },
    ],
  },
  none: { duration: 0, frames: [] },
} satisfies Record<string, Preset>;

export type IconPreset = keyof typeof PRESETS;

export interface AnimatedIconProps extends LucideProps {
  /** Plays subtle WAAPI micro-motion on host hover/focus. Default true. */
  animated?: boolean;
  /** Plays once on mount (useful for confirmation icons). */
  animateOnMount?: boolean;
}

const HOST_SELECTOR =
  'button, a, label, summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [data-icon-host]';

function playPreset(svg: SVGSVGElement, preset: Preset): void {
  if (
    !preset.frames.length ||
    prefersReducedMotion() ||
    typeof svg.animate !== "function"
  ) {
    return;
  }
  if (svg.getAnimations({ subtree: true }).some((a) => a.playState === "running")) {
    return;
  }
  svg.animate(preset.frames, { duration: preset.duration, easing: SOFT_EASE });
}

export function withAnimatedIcon(
  BaseIcon: ComponentType<LucideProps>,
  presetName: IconPreset
) {
  const preset = PRESETS[presetName];

  const AnimatedIcon = forwardRef<SVGSVGElement, AnimatedIconProps>(
    function AnimatedIcon(
      { animated = true, animateOnMount = false, className, ...rest },
      forwardedRef
    ) {
      const svgRef = useRef<SVGSVGElement | null>(null);

      const setRef = useCallback(
        (node: SVGSVGElement | null) => {
          svgRef.current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        },
        [forwardedRef]
      );

      useEffect(() => {
        const svg = svgRef.current;
        if (!svg || !animated || !preset.frames.length) return;

        const host = svg.closest<HTMLElement>(HOST_SELECTOR) ?? svg;
        const run = (event?: Event) => {
          if (event instanceof PointerEvent && event.pointerType === "touch") {
            return;
          }
          playPreset(svg, preset);
        };
        const onFocus = () => {
          if (host.matches(":focus-visible")) playPreset(svg, preset);
        };

        host.addEventListener("pointerenter", run);
        host.addEventListener("focusin", onFocus);
        const raf = animateOnMount
          ? requestAnimationFrame(() => playPreset(svg, preset))
          : 0;

        return () => {
          host.removeEventListener("pointerenter", run);
          host.removeEventListener("focusin", onFocus);
          if (raf) cancelAnimationFrame(raf);
        };
      }, [animated, animateOnMount]);

      return (
        <BaseIcon
          ref={setRef}
          className={cn("shrink-0", className)}
          {...rest}
        />
      );
    }
  );

  AnimatedIcon.displayName = `Animated(${BaseIcon.displayName ?? BaseIcon.name ?? "Icon"})`;
  return AnimatedIcon;
}

export const ArrowRightIcon = withAnimatedIcon(ArrowRight, "nudgeRight");
export const ArrowLeftIcon = withAnimatedIcon(ArrowLeft, "nudgeLeft");
export const ArrowUpRightIcon = withAnimatedIcon(ArrowUpRight, "float");
export const BellIcon = withAnimatedIcon(Bell, "wiggle");
export const CheckIcon = withAnimatedIcon(Check, "pop");
export const CheckCircle2Icon = withAnimatedIcon(CheckCircle2, "pop");
export const ChevronDownIcon = withAnimatedIcon(ChevronDown, "nudgeDown");
export const ChevronLeftIcon = withAnimatedIcon(ChevronLeft, "nudgeLeft");
export const ChevronRightIcon = withAnimatedIcon(ChevronRight, "nudgeRight");
export const CommandIcon = withAnimatedIcon(Command, "pop");
export const CopyIcon = withAnimatedIcon(Copy, "pop");
export const DownloadIcon = withAnimatedIcon(Download, "nudgeDown");
export const ExternalLinkIcon = withAnimatedIcon(ExternalLink, "float");
export const FileBarChartIcon = withAnimatedIcon(FileBarChart, "pulse");
export const LandmarkIcon = withAnimatedIcon(Landmark, "pulse");
export const LoaderCircleIcon = withAnimatedIcon(LoaderCircle, "none");
export const PlusIcon = withAnimatedIcon(Plus, "spinSlow");
export const RefreshCwIcon = withAnimatedIcon(RefreshCw, "spin");
export const SearchIcon = withAnimatedIcon(Search, "tiltUp");
export const SettingsIcon = withAnimatedIcon(Settings, "spinSlow");
export const ShieldCheckIcon = withAnimatedIcon(ShieldCheck, "pop");
export const SlidersHorizontalIcon = withAnimatedIcon(SlidersHorizontal, "pop");
export const SparklesIcon = withAnimatedIcon(Sparkles, "pulse");
export const Trash2Icon = withAnimatedIcon(Trash2, "shake");
export const TrendingUpIcon = withAnimatedIcon(TrendingUp, "float");
export const UploadCloudIcon = withAnimatedIcon(UploadCloud, "nudgeUp");
export const WalletIcon = withAnimatedIcon(Wallet, "pop");
export const XIcon = withAnimatedIcon(X, "pop");
