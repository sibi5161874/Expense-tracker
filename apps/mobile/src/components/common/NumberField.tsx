import { useState } from "react";
import { TextField } from "@/components/common/TextField";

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
 * Parsing on every keystroke and echoing the number back (the previous pattern) dropped the
 * trailing "." and made decimals impossible to type. */
export function NumberField({ label, value, onChange, error, placeholder = "0", helperText }: NumberFieldProps) {
  const [text, setText] = useState(typeof value === "number" && Number.isFinite(value) ? String(value) : "");
  return (
    <TextField
      label={label}
      mono
      keyboardType="decimal-pad"
      value={text}
      placeholder={placeholder}
      error={error}
      helperText={helperText}
      onChangeText={(next) => {
        const cleaned = next.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
        setText(cleaned);
        const parsed = Number.parseFloat(cleaned);
        onChange(Number.isFinite(parsed) ? parsed : undefined);
      }}
    />
  );
}
