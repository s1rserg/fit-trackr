import { sql } from "drizzle-orm";
import { check, integer, numeric, pgTable, primaryKey } from "drizzle-orm/pg-core";

import { performedExercises } from "./performed-exercises";

export const workoutSets = pgTable("workout_sets", {
  performedExerciseId: integer("performed_exercise_id")
    .notNull()
    .references(() => performedExercises.id, { onDelete: "cascade" }),
  setIndex: integer("set_index").notNull(),
  weight: numeric("weight").notNull(),
  reps: integer("reps").notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.performedExerciseId, table.setIndex] }),
  positiveIndex: check("workout_sets_set_index_check", sql`${table.setIndex} > 0`),
  validWeight: check("workout_sets_weight_check", sql`${table.weight} >= 0 AND ${table.weight} < 'Infinity'::numeric`),
  positiveReps: check("workout_sets_reps_check", sql`${table.reps} > 0`),
}));
