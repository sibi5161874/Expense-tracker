import { z } from "zod";

export const QuickAddKind = z.enum(["transaction", "investment", "cashbook", "unknown"]);
export const QuickAddType = z.enum(["expense", "income", "transfer"]);
export const QuickAddAction = z.enum(["BUY", "SELL", "DIVIDEND"]);

export const QuickAddCandidate = z.object({
  type: QuickAddType.optional(),
  amount: z.number().nonnegative().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  action: QuickAddAction.optional(),
  symbol: z.string().optional(),
  quantity: z.number().positive().optional(),
  price: z.number().nonnegative().optional(),
  fees: z.number().nonnegative().optional(),
  counterparty: z.string().optional(),
  flow: z.enum(["Gave", "Received"]).optional(),
});

export const QuickAddAmbiguity = z.object({
  field: z.string(),
  reason: z.string(),
  alternatives: z.array(z.string()).optional(),
});

export const ParseResult = z.object({
  kind: QuickAddKind,
  candidate: QuickAddCandidate,
  confidence: z.number().min(0).max(1),
  sourceSpans: z.record(z.string(), z.string()),
  missing: z.array(z.string()),
  ambiguities: z.array(QuickAddAmbiguity),
  source: z.enum(["local", "llm", "merged"]),
  sourceText: z.string(),
  reasoning: z.string().optional(),
});

export type QuickAddKind = z.infer<typeof QuickAddKind>;
export type QuickAddType = z.infer<typeof QuickAddType>;
export type QuickAddAction = z.infer<typeof QuickAddAction>;
export type QuickAddCandidate = z.infer<typeof QuickAddCandidate>;
export type QuickAddAmbiguity = z.infer<typeof QuickAddAmbiguity>;
export type ParseResult = z.infer<typeof ParseResult>;

/**
 * Plain JSON Schema mirror of `ParseResult`'s `candidate` fields, for Groq's
 * `response_format: json_schema` (strict mode needs a literal JSON schema, not a Zod
 * instance). Keep this in sync with `QuickAddCandidate` by hand — it's deliberately a
 * narrower, LLM-facing shape (no sourceSpans/ambiguities, those are computed locally).
 */
export const QUICK_ADD_JSON_SCHEMA = {
  name: "quick_add_extraction",
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      kind: { type: "string", enum: ["transaction", "investment", "cashbook", "unknown"] },
      candidate: {
        type: "object",
        additionalProperties: false,
        properties: {
          type: { type: ["string", "null"], enum: ["expense", "income", "transfer", null] },
          amount: { type: ["number", "null"] },
          description: { type: ["string", "null"] },
          category: { type: ["string", "null"] },
          date: { type: ["string", "null"] },
          action: { type: ["string", "null"], enum: ["BUY", "SELL", "DIVIDEND", null] },
          symbol: { type: ["string", "null"] },
          quantity: { type: ["number", "null"] },
          price: { type: ["number", "null"] },
          fees: { type: ["number", "null"] },
          counterparty: { type: ["string", "null"] },
        },
        required: [
          "type",
          "amount",
          "description",
          "category",
          "date",
          "action",
          "symbol",
          "quantity",
          "price",
          "fees",
          "counterparty",
        ],
      },
      confidence: { type: "number" },
      missing: { type: "array", items: { type: "string" } },
      reasoning: { type: "string" },
    },
    required: ["kind", "candidate", "confidence", "missing", "reasoning"],
  },
} as const;
