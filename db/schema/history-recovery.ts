import { sql } from "drizzle-orm";
import { boolean, check, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";

import type { HistorySet, RecoveryStatus } from "@/features/training-history/domain/recovery";
import { performedExercises } from "./performed-exercises";

export const historyRecovery = pgTable("history_recovery", {
  performedExerciseId: integer("performed_exercise_id").primaryKey()
    .references(() => performedExercises.id, { onDelete: "cascade" }),
  status: text("status").$type<RecoveryStatus>().notNull(),
  reason: text("reason").notNull(),
  proposedSets: jsonb("proposed_sets").$type<HistorySet[]>().notNull().default([]),
  hasWarmup: boolean("has_warmup").notNull().default(false),
}, (table) => ({
  statusCheck: check("history_recovery_status_check", sql`${table.status} IN ('structured', 'reconstructed', 'needs_review', 'summary_only', 'corrected')`),
}));
