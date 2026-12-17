import { useState } from "react";
import { TextField } from "@/components/common/TextField";
import { displayDecimalText, parseDecimalText, sanitizeDecimalText } from "@/lib/decimalInput";

interface NumberFieldProps {
  label: string;
  value: unknown;
  onChange: (next: number | undefined) => void;
  error?: string;
  placeholder?: string;
  helperText?: string;
}

/** Numeric input that keeps the raw text while typing, so "7." and "0.0" survive until the
 * next digit. The reported value is the parsed number, or undefined when the field is blank.
 * A value set from outside (form reset, quick-add prefill) replaces the typed text. */
export function NumberField({ label, value, onChange, error, placeholder = "0", helperText }: NumberFieldProps) {
  const numericValue = typeof value === "number" && Number.isFinite(value) ? value : undefined;
  const [text, setText] = useState(numericValue === undefined ? "" : String(numericValue));
  return (
    <TextField
      label={label}
      mono
      keyboardType="decimal-pad"
      value={displayDecimalText(text, numericValue)}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      onChangeText={(next) => {
        const cleaned = sanitizeDecimalText(next);
        setText(cleaned);
        onChange(parseDecimalText(cleaned));
      }}
    />
  );
}
