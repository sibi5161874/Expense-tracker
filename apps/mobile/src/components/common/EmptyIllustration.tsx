import type { ReactElement } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";

/** The 14 Stitch empty-state illustrations: 1.75px line art on a 108 grid, ink in on-surface,
 * one emerald or plum accent, amber for money-out cues. Ported path-for-path from
 * `empty_states_interactive_14`. */
export type EmptyIllustrationKind =
  | "bankAccounts"
  | "transactions"
  | "searchEmpty"
  | "portfolio"
  | "investmentLog"
  | "assets"
  | "goals"
  | "cashbook"
  | "insurance"
  | "budgets"
  | "categories"
  | "reports"
  | "recurring"
  | "offline";

const AMBER = "#F59E0B";
const ONLINE = "#22C55E";

interface ArtProps {
  ink: string;
  cardBg: string;
  accent: string;
}

const ART: Record<EmptyIllustrationKind, (props: ArtProps) => ReactElement> = {
  bankAccounts: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M18 28H24M21 25V31" stroke={ink} strokeOpacity="0.25" strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M84 80H90" stroke={ink} strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" />
      <Rect x="64" y="25" width="22" height="16" rx="4" stroke={ink} strokeOpacity="0.25" strokeWidth="1.5" />
      <Rect x="22" y="34" width="58" height="40" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M22 46H80" stroke={ink} strokeWidth="1.75" />
      <Path d="M32 58H54M32 64H46" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
      <Circle cx="78" cy="68" r="11" fill={cardBg} stroke={accent} strokeWidth="1.75" />
      <Circle cx="78" cy="68" r="11" fill={accent} fillOpacity="0.16" />
      <Path d="M74 68H82M78 64V72" stroke={accent} strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  transactions: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M20 30H26M23 27V33" stroke={ink} strokeOpacity="0.24" strokeWidth="1.5" strokeLinecap="round" />
      <Path d="M82 26H88" stroke={ink} strokeOpacity="0.2" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" />
      <Path d="M30 24H68V80L61 75L55 80L49 75L43 80L36 75L30 80V24Z" fill={cardBg} stroke={ink} strokeWidth="1.75" strokeLinejoin="round" />
      <Path d="M39 38H59M39 47H55M39 56H49" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
      <Circle cx="70" cy="66" r="9" fill={AMBER} fillOpacity="0.2" stroke={AMBER} strokeWidth="1.75" />
      <Circle cx="76" cy="73" r="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M73.5 71H78.5M73.5 73.5H78.5M75.5 73.5L78 76.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  searchEmpty: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M22 38H64M22 50H56M22 62H48" stroke={ink} strokeOpacity="0.3" strokeWidth="1.75" strokeLinecap="round" />
      <Circle cx="64" cy="54" r="17" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M76 66L86 76" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      <Path d="M60 50C60 47.8 61.8 46 64 46C66.2 46 68 47.8 68 50C68 51.8 66.5 52.8 64 54V56" stroke={accent} strokeWidth="1.75" strokeLinecap="round" />
      <Circle cx="64" cy="60" r="1.2" fill={accent} />
    </>
  ),
  portfolio: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M82 25H88M85 22V28" stroke={ink} strokeOpacity="0.25" strokeWidth="1.5" strokeLinecap="round" />
      <Rect x="22" y="28" width="62" height="50" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M32 64L45 51L56 58L72 40" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="72" cy="40" r="3.5" fill={accent} />
      <Path d="M32 69H74" stroke={ink} strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round" />
      <Circle cx="78" cy="70" r="10" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M75.5 67.5H80.5M75.5 70H80.5M77.5 70L80 73.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  investmentLog: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="28" y="24" width="50" height="60" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="36" y="34" width="16" height="8" rx="4" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.5" />
      <Path d="M58 38H70M36 52H68M36 62H60" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
      <Path d="M70 64L82 52L86 56L74 68L68 70L70 64Z" fill={cardBg} stroke={ink} strokeWidth="1.75" strokeLinejoin="round" />
    </>
  ),
  assets: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M22 78H30" stroke={ink} strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" />
      <Rect x="24" y="30" width="60" height="48" rx="10" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="32" y="38" width="44" height="32" rx="6" stroke={ink} strokeOpacity="0.35" strokeWidth="1.5" />
      <Circle cx="54" cy="54" r="9" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.75" />
      <Path d="M54 50V58M50 54H58" stroke={accent} strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  goals: ({ ink, cardBg, accent }) => (
    <>
      <Circle cx="24" cy="34" r="2" fill={ink} fillOpacity="0.22" />
      <Circle cx="54" cy="54" r="26" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Circle cx="54" cy="54" r="16" stroke={ink} strokeOpacity="0.4" strokeWidth="1.75" />
      <Circle cx="54" cy="54" r="6" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="1.75" />
      <Path d="M54 54L74 34M74 34H67M74 34V41" stroke={ink} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  cashbook: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="28" y="26" width="52" height="56" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M38 26V82" stroke={ink} strokeOpacity="0.35" strokeWidth="1.75" />
      <Path d="M47 43H69M65 39L69 43L65 47" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M69 61H47M51 57L47 61L51 65" stroke={AMBER} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  insurance: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M54 24L78 34V53C78 67 67.5 77.5 54 83C40.5 77.5 30 67 30 53V34L54 24Z" fill={cardBg} stroke={ink} strokeWidth="1.75" strokeLinejoin="round" />
      <Circle cx="54" cy="52" r="10" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.75" />
      <Path d="M49.5 52L52.5 55L58.5 49" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  budgets: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="22" y="34" width="64" height="40" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="30" y="49" width="48" height="8" rx="4" stroke={ink} strokeOpacity="0.35" strokeWidth="1.5" />
      <Rect x="30" y="49" width="28" height="8" rx="4" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.5" />
      <Circle cx="58" cy="53" r="6" fill={cardBg} stroke={accent} strokeWidth="2" />
    </>
  ),
  categories: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="28" y="28" width="22" height="22" rx="6" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="58" y="28" width="22" height="22" rx="6" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.75" />
      <Rect x="28" y="58" width="22" height="22" rx="6" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="58" y="58" width="22" height="22" rx="6" fill={cardBg} stroke={ink} strokeOpacity="0.45" strokeWidth="1.75" strokeDasharray="3 3" />
    </>
  ),
  reports: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="24" y="28" width="60" height="52" rx="8" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Rect x="35" y="54" width="8" height="16" rx="2" stroke={ink} strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2 2" />
      <Rect x="50" y="42" width="8" height="28" rx="2" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.5" />
      <Rect x="65" y="48" width="8" height="22" rx="2" stroke={ink} strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2 2" />
    </>
  ),
  recurring: ({ ink, cardBg, accent }) => (
    <>
      <Rect x="36" y="36" width="36" height="36" rx="7" fill={cardBg} stroke={ink} strokeWidth="1.75" />
      <Path d="M36 46H72" stroke={ink} strokeWidth="1.75" />
      <Path d="M46 32V38M62 32V38" stroke={ink} strokeWidth="1.75" strokeLinecap="round" />
      <Path d="M26 50C28 36 40 25 55 25C64 25 72 29 77 35" stroke={accent} strokeWidth="1.75" strokeLinecap="round" />
      <Path d="M77 28V35H70" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  offline: ({ ink, cardBg, accent }) => (
    <>
      <Path d="M34 68H72C78.6 68 84 62.6 84 56C84 49.9 79.4 44.8 73.4 44.1C71.1 35.4 63.2 29 53.8 29C42.6 29 33.5 38.1 33.5 49.3C33.5 50 33.5 50.6 33.6 51.3C28.1 52.3 24 57.1 24 62.8C24 65.7 28.5 68 34 68Z" fill={cardBg} stroke={ink} strokeWidth="1.75" strokeLinejoin="round" />
      <Path d="M30 74L78 26" stroke={AMBER} strokeWidth="2" strokeLinecap="round" />
      <Circle cx="54" cy="78" r="3" fill={ONLINE} />
    </>
  ),
};

const ACCENT_TONE: Record<EmptyIllustrationKind, "emerald" | "plum"> = {
  bankAccounts: "emerald",
  transactions: "emerald",
  searchEmpty: "plum",
  portfolio: "emerald",
  investmentLog: "emerald",
  assets: "emerald",
  goals: "plum",
  cashbook: "emerald",
  insurance: "emerald",
  budgets: "emerald",
  categories: "plum",
  reports: "plum",
  recurring: "emerald",
  offline: "emerald",
};

export function EmptyIllustration({ kind, size = 108 }: { kind: EmptyIllustrationKind; size?: number }) {
  const { theme } = useTheme();
  const accent = ACCENT_TONE[kind] === "plum" ? theme.secondary : theme.success;
  const Art = ART[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 108 108" fill="none">
      <Art ink={theme.onSurface} cardBg={theme.surfaceContainerLowest} accent={accent} />
    </Svg>
  );
}
