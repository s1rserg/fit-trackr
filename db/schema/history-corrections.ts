import { bigint, integer, jsonb, pgTable, timestamp } from "drizzle-orm/pg-core";

import { performedExercises } from "./performed-exercises";
import { workouts } from "./workouts";

export const historyCorrections = pgTable("history_corrections", {
  id: bigint("id", { mode: "bigint" }).primaryKey().generatedAlwaysAsIdentity(),
  workoutId: integer("workout_id").notNull().references(() => workouts.id, { onDelete: "cascade" }),
  performedExerciseId: integer("performed_exercise_id").references(() => performedExercises.id, { onDelete: "cascade" }),
  correctedAt: timestamp("corrected_at", { withTimezone: true }).notNull().defaultNow(),
  beforeValue: jsonb("before_value").notNull(),
  afterValue: jsonb("after_value").notNull(),
});
