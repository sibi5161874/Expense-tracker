import { z } from "zod";
import { isoDate } from "./isoDate";

export const assetVehicleSchema = z.object({
  description: z.string().min(1, "Description is required"),
  vehicle_type: z.enum(["Car", "Two Wheeler", "Commercial", "Other"]),
  registration_number: z.string().optional(),
  purchase_value: z.number().nonnegative(),
  current_value: z.number().nonnegative(),
  purchase_date: isoDate("Purchase date is required"),
});

export type AssetVehicleInput = z.infer<typeof assetVehicleSchema>;
