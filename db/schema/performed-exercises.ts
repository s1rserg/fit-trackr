import { boolean, integer, pgTable, real, serial, text } from "drizzle-orm/pg-core";

import { exercises } from "./exercises";
import { workouts } from "./workouts";

export const performedExercises = pgTable("performed_exercises", {
  historyRevision: integer("history_revision").notNull().default(0),
  id: serial("id").primaryKey(),
  workoutId: integer("workout_id")
    .notNull()
    .references(() => workouts.id, { onDelete: "cascade" }),
  exerciseId: integer("exercise_id")
    .notNull()
    .references(() => exercises.id, { onDelete: "restrict" }),
  hasWarmup: boolean("has_warmup").notNull().default(false),
  rawInput: text("raw_input"),
  note: text("note"),
  weight: real("weight").notNull().default(0),
  reps: integer("reps").notNull().default(0),
  orderIndex: integer("order_index").notNull(),
});
