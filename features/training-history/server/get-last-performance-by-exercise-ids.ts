import "server-only";

import { desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { exercises, historyRecovery, performedExercises, workouts } from "@/db/schema";

import { getPerformance } from "@/features/training-history/domain/performance";
import { getRecordedSets } from "./get-recorded-sets";
import type { WorkoutSetLog } from "@/features/workouts/types";

type LastPerformance = {
  performedExerciseId: number;
  sets: WorkoutSetLog[];
  hasWarmup: boolean;
  note: string;
  progressMetric: "weight" | "reps";
  workoutDate: Date | null;
  weight: number;
  reps: number;
};

export async function getLastPerformanceByExerciseIds(exerciseIds: number[]) {
  if (exerciseIds.length === 0) {
    return new Map<number, LastPerformance>();
  }

  const rows = await db
    .select({
      performedExerciseId: performedExercises.id,
      exerciseId: performedExercises.exerciseId,
      hasWarmup: performedExercises.hasWarmup,
      recoveredWarmup: historyRecovery.hasWarmup,
      progressMetric: exercises.progressMetric,
      note: performedExercises.note,
      workoutDate: workouts.dateCompleted,
      weight: performedExercises.weight,
      reps: performedExercises.reps,
    })
    .from(performedExercises)
    .innerJoin(workouts, eq(performedExercises.workoutId, workouts.id))
    .innerJoin(exercises, eq(performedExercises.exerciseId, exercises.id))
    .leftJoin(historyRecovery, eq(historyRecovery.performedExerciseId, performedExercises.id))
    .where(inArray(performedExercises.exerciseId, exerciseIds))
    .orderBy(desc(workouts.dateCompleted), desc(workouts.id), desc(performedExercises.id));

  const latest = new Map<number, LastPerformance>();

  for (const row of rows) {
    if (!latest.has(row.exerciseId)) {
      latest.set(row.exerciseId, {
        performedExerciseId: row.performedExerciseId,
        sets: [],
        hasWarmup: row.recoveredWarmup ?? row.hasWarmup,
        progressMetric: row.progressMetric,
        note: row.note ?? "",
        workoutDate: row.workoutDate,
        weight: row.weight,
        reps: row.reps,
      });
    }
  }

  const sets = await getRecordedSets(Array.from(latest.values(), (item) => item.performedExerciseId));
  for (const item of latest.values()) {
    item.sets = sets.get(item.performedExerciseId) ?? [];
    const { weight, reps } = getPerformance(item, item.sets, item.progressMetric);
    item.weight = weight;
    item.reps = reps;
  }
  return latest;
}
