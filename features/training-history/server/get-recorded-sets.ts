import "server-only";

import { asc, inArray } from "drizzle-orm";

import { db } from "@/db";
import { workoutSets } from "@/db/schema";
import type { WorkoutSetLog } from "@/features/workouts/types";

export async function getRecordedSets(performedExerciseIds: number[]) {
  const grouped = new Map<number, WorkoutSetLog[]>();
  if (performedExerciseIds.length === 0) return grouped;

  const rows = await db.select().from(workoutSets)
    .where(inArray(workoutSets.performedExerciseId, performedExerciseIds))
    .orderBy(asc(workoutSets.setIndex));

  for (const row of rows) {
    const sets = grouped.get(row.performedExerciseId) ?? [];
    sets.push({ setIndex: row.setIndex, weight: Number(row.weight), reps: row.reps, completed: true });
    grouped.set(row.performedExerciseId, sets);
  }

  return grouped;
}
