import { z } from "zod";

export const brokerageProfileSchema = z.object({
  id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
  broker_name: z.string().min(1, "Broker name is required"),
  client_id: z.string().nullable().optional(),
  broker_account_id: z.string().uuid("Broker account is required"),
  settlement_account_id: z.string().uuid("Settlement account is required"),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export type BrokerageProfileInput = z.infer<typeof brokerageProfileSchema>;
