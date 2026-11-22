"use server";

import { desc, eq } from "drizzle-orm";

import { hasWorkoutAccess } from "@/features/auth/server-session";
import { db } from "@/db";
import { exercises, historyRecovery, performedExercises, workouts } from "@/db/schema";

import { getRecordedSets } from "./get-recorded-sets";
import type { WorkoutSetLog } from "@/features/workouts/types";

import { getPerformance, getRecoveryLabel, hasKnownWeight } from "@/features/training-history/domain/performance";

export type ExerciseRecentHistoryItem = {
  performedExerciseId: number;
  sets: WorkoutSetLog[];
  hasWarmup: boolean;
  knownWeight: boolean;
  recoveryLabel: string | null;
  workoutId: number;
  workoutType: string;
  dateCompleted: Date;
  weight: number;
  reps: number;
  note: string | null;
};

export async function getExerciseRecentHistory(
  exerciseId: number,
  limit: number = 5,
): Promise<ExerciseRecentHistoryItem[]> {
  if (!Number.isInteger(exerciseId) || exerciseId <= 0 || !await hasWorkoutAccess()) {
    return [];
  }

  try {
    const rows = await db
      .select({
        performedExerciseId: performedExercises.id,
        workoutId: workouts.id,
        workoutType: workouts.type,
        dateCompleted: workouts.dateCompleted,
        weight: performedExercises.weight,
        reps: performedExercises.reps,
        hasWarmup: performedExercises.hasWarmup,
        recoveredWarmup: historyRecovery.hasWarmup,
        status: historyRecovery.status,
        metric: exercises.progressMetric,
        note: performedExercises.note,
      })
      .from(performedExercises)
      .innerJoin(workouts, eq(performedExercises.workoutId, workouts.id))
      .innerJoin(exercises, eq(exercises.id, performedExercises.exerciseId))
      .leftJoin(historyRecovery, eq(historyRecovery.performedExerciseId, performedExercises.id))
      .where(eq(performedExercises.exerciseId, exerciseId))
      .orderBy(desc(workouts.dateCompleted), desc(workouts.id), desc(performedExercises.id))
      .limit(Number.isInteger(limit) ? Math.min(20, Math.max(1, limit)) : 5);

    const sets = await getRecordedSets(rows.map((row) => row.performedExerciseId));
    return rows.map((row) => {
      const recorded = sets.get(row.performedExerciseId) ?? [];
      const { weight, reps } = getPerformance(row, recorded, row.metric);
      return {
        ...row, weight, reps, sets: recorded,
        hasWarmup: row.recoveredWarmup ?? row.hasWarmup,
        knownWeight: hasKnownWeight(row.metric, weight, recorded.length > 0),
        recoveryLabel: getRecoveryLabel(row.status, recorded.length > 0),
      };
    });
  } catch (error) {
    console.error("Failed to fetch exercise recent history:", error);
    return [];
  }
}
