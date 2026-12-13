export type PasswordStrength = "empty" | "tooShort" | "fair" | "strong";

export interface PasswordStrengthResult {
  /** 0-4 filled segments of the Stitch strength meter. */
  score: number;
  strength: PasswordStrength;
  label: string;
}

const LABELS: Record<PasswordStrength, string> = {
  empty: "",
  tooShort: "Too short",
  fair: "Fair password",
  strong: "Strong password",
};

/** Same scoring as the Stitch reset-password screen: length 6+, length 10+, a digit or
 * symbol, and mixed case each add one segment. Under 8 characters is never "fair",
 * because the shared auth schema rejects it. */
export function scorePassword(value: string): PasswordStrengthResult {
  if (value.length === 0) return { score: 0, strength: "empty", label: LABELS.empty };
  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(value)) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;

  let strength: PasswordStrength = "tooShort";
  if (value.length >= 8 && score >= 3) strength = "strong";
  else if (value.length >= 8 && score >= 2) strength = "fair";
  return { score, strength, label: LABELS[strength] };
}
