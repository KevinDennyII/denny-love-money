import { insertSavingsAllocationSchema, insertSavingsGoalSchema, insertIncomeSchema } from "@shared/schema";
import { z } from "zod";

const optionalAccountIdField = z.preprocess(
  (val) => (val === "" ? null : val),
  z.string().nullable().optional(),
);

export const savingsFormSchema = insertSavingsAllocationSchema.extend({
  amount: z.string().min(1, "Amount is required"),
  accountId: optionalAccountIdField,
});

export const incomeFormSchema = insertIncomeSchema.extend({
  amount: z.string().optional(),
  accountId: optionalAccountIdField,
});

export const savingsGoalFormSchema = insertSavingsGoalSchema.extend({
  targetAmount: z.string().min(1, "Target amount is required"),
  currentAmount: z.string().optional(),
  accountId: optionalAccountIdField,
  category: z.enum(["trip", "purchase", "other"]),
  targetDate: z.preprocess(
    (val) => (val === "" ? null : val),
    z.string().nullable().optional(),
  ),
});

export type SavingsFormValues = z.infer<typeof savingsFormSchema>;
export type IncomeFormValues = z.infer<typeof incomeFormSchema>;
export type SavingsGoalFormValues = z.infer<typeof savingsGoalFormSchema>;

export const GOAL_CATEGORIES = [
  { value: "trip", label: "Trip" },
  { value: "purchase", label: "Large purchase" },
  { value: "other", label: "Other" },
] as const;
