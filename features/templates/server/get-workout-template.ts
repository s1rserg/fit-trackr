import "server-only";

import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { exercises, workoutTemplateItems } from "@/db/schema";
import type { WorkoutType } from "@/features/workouts/constants";

export function getWorkoutTemplate(type: WorkoutType) {
  return db
    .select({
      exerciseId: exercises.id,
      name: exercises.name,
      description: exercises.description,
      progressMetric: exercises.progressMetric,
      targetSets: workoutTemplateItems.targetSets,
      targetReps: workoutTemplateItems.targetReps,
      orderIndex: workoutTemplateItems.orderIndex,
    })
    .from(workoutTemplateItems)
    .innerJoin(exercises, eq(workoutTemplateItems.exerciseId, exercises.id))
    .where(eq(workoutTemplateItems.workoutType, type))
    .orderBy(asc(workoutTemplateItems.orderIndex), asc(workoutTemplateItems.id));

}
