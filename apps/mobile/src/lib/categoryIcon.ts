import {
  ArrowLeftRight,
  Car,
  Coffee,
  HeartPulse,
  Home,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react-native";

const CATEGORY_ICONS: Array<{ pattern: RegExp; icon: LucideIcon }> = [
  { pattern: /coffee|dining|food|restaurant|cafe|swiggy|zomato/i, icon: Coffee },
  { pattern: /grocer|shopping|clothes|amazon|flipkart/i, icon: ShoppingBag },
  { pattern: /util|electric|power|bill|internet|mobile|recharge/i, icon: Zap },
  { pattern: /rent|housing|home/i, icon: Home },
  { pattern: /fuel|petrol|travel|transport|uber|ola|cab/i, icon: Car },
  { pattern: /health|medical|pharma|hospital/i, icon: HeartPulse },
  { pattern: /invest|sip|mutual|stock/i, icon: TrendingUp },
  { pattern: /salary|income|freelance|refund|cashback|interest/i, icon: Wallet },
];

/** Picks a line icon from the category name (then the note) for list rows; transfers and
 * anything unrecognised fall back to neutral glyphs rather than guessing. */
export function categoryIcon(type: "Income" | "Expense" | "Transfer", category: string | null, note?: string | null): LucideIcon {
  if (type === "Transfer") return ArrowLeftRight;
  const haystack = `${category ?? ""} ${note ?? ""}`;
  return CATEGORY_ICONS.find((entry) => entry.pattern.test(haystack))?.icon ?? ReceiptText;
}
