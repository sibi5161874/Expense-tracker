import type { GoalStatus } from "@repo/shared/logic";

export const GOAL_CATEGORIES = ["Emergency", "Travel", "Home", "Education", "Vehicle", "Health", "Retirement", "Gadgets", "Other"] as const;

export type GoalIconKey = "shield" | "plane" | "home" | "graduation" | "car" | "health" | "laptop" | "sprout" | "ring" | "target";

// Word-start matching, so "Parents" does not hit "rent" and "Scary" does not hit "car".
const ICON_RULES: Array<{ pattern: RegExp; icon: GoalIconKey }> = [
  { pattern: /\b(emergency|rainy|buffer|safety)/i, icon: "shield" },
  { pattern: /\b(trip|travel|vacation|holiday|tour)/i, icon: "plane" },
  { pattern: /\b(health|medical|hospital|parent|insurance)/i, icon: "health" },
  { pattern: /\b(home|house|flat|apartment|property|rent\b)/i, icon: "home" },
  { pattern: /\b(educat|college|school|study|course|tuition)/i, icon: "graduation" },
  { pattern: /\b(car|bike|vehicle|scooter)\b/i, icon: "car" },
  { pattern: /\b(laptop|computer|workstation|phone|gadget|camera)/i, icon: "laptop" },
  { pattern: /\b(retire|pension|corpus)/i, icon: "sprout" },
  { pattern: /\b(wedding|marriage|ring)\b/i, icon: "ring" },
];

/** Picks an icon from the goal's name first (it is the most specific), then its category. */
export function goalIconKey(name: string, category: string): GoalIconKey {
  for (const source of [name, category]) {
    const match = ICON_RULES.find((rule) => rule.pattern.test(source));
    if (match) return match.icon;
  }
  return "target";
}

export type GoalTone = "success" | "warning" | "destructive" | "primary";

export const GOAL_STATUS_TONE: Record<GoalStatus, GoalTone> = {
  Achieved: "success",
  "On Track": "primary",
  Behind: "warning",
  Overdue: "destructive",
};

/** Sentence case for the pill: "On Track" reads "On track". */
export function goalStatusLabel(status: GoalStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

const PRIORITY_RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

interface RankableGoal {
  id: string;
  priority: string;
  target_date: string;
  saved_amount: number;
  target_amount: number;
}

/** Order goals so the featured card is the most pressing unfinished one: unfinished before
 * achieved, then higher priority, then the nearest target date. */
export function orderGoals<T extends RankableGoal>(goals: T[]): T[] {
  return [...goals].sort((a, b) => {
    const aDone = a.saved_amount >= a.target_amount ? 1 : 0;
    const bDone = b.saved_amount >= b.target_amount ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const rank = (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3);
    if (rank !== 0) return rank;
    return a.target_date.localeCompare(b.target_date);
  });
}

/** "Jun 2027" for a YYYY-MM-DD date, without the UTC shift of new Date("YYYY-MM-DD"). */
export function formatTargetMonth(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}
