import { relations } from "drizzle-orm";

import { exercises } from "./exercises";
import { historyRecovery } from "./history-recovery";
import { performedExercises } from "./performed-exercises";
import { workoutTemplateItems } from "./workout-template-items";
import { workoutSets } from "./workout-sets";
import { workouts } from "./workouts";

export const workoutsRelations = relations(workouts, ({ many }) => ({
  performedExercises: many(performedExercises),
}));

export const exercisesRelations = relations(exercises, ({ many }) => ({
  performedExercises: many(performedExercises),
  templateItems: many(workoutTemplateItems),
}));

export const workoutTemplateItemsRelations = relations(workoutTemplateItems, ({ one }) => ({
  exercise: one(exercises, {
    fields: [workoutTemplateItems.exerciseId],
    references: [exercises.id],
  }),
}));

export const performedExercisesRelations = relations(performedExercises, ({ one, many }) => ({
  sets: many(workoutSets),
  recovery: one(historyRecovery, {
    fields: [performedExercises.id],
    references: [historyRecovery.performedExerciseId],
  }),
  workout: one(workouts, {
    fields: [performedExercises.workoutId],
    references: [workouts.id],
  }),
  exercise: one(exercises, {
    fields: [performedExercises.exerciseId],
    references: [exercises.id],
  }),
}));

export const workoutSetsRelations = relations(workoutSets, ({ one }) => ({
  performedExercise: one(performedExercises, {
    fields: [workoutSets.performedExerciseId],
    references: [performedExercises.id],
  }),
}));
