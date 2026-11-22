import "server-only";

import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { exercises, performedExercises, workouts } from "@/db/schema";
import { getPerformance, hasKnownWeight } from "@/features/training-history/domain/performance";
import { getRecordedSets } from "./get-recorded-sets";
import type { ExerciseProgressSeries } from "@/features/workouts/types";

export async function getExerciseProgress(): Promise<ExerciseProgressSeries[]> {
  const rows = await db
    .select({
      performedExerciseId: performedExercises.id,
      exerciseId: performedExercises.exerciseId,
      workoutId: workouts.id,
      workoutType: workouts.type,
      dateCompleted: workouts.dateCompleted,
      name: exercises.name,
      description: exercises.description,
      progressMetric: exercises.progressMetric,
      weight: performedExercises.weight,
      reps: performedExercises.reps,
    })
    .from(performedExercises)
    .innerJoin(exercises, eq(performedExercises.exerciseId, exercises.id))
    .innerJoin(workouts, eq(performedExercises.workoutId, workouts.id))
    .orderBy(
      asc(exercises.name),
      asc(workouts.dateCompleted),
      asc(workouts.id),
      asc(performedExercises.orderIndex),
    );

  const recordedSets = await getRecordedSets(rows.map((row) => row.performedExerciseId));
  const grouped = new Map<number, ExerciseProgressSeries>();
  for (const stored of rows) {
    const sets = recordedSets.get(stored.performedExerciseId) ?? [];
    const row = { ...stored, ...getPerformance(stored, sets, stored.progressMetric) };
    if (row.reps <= 0 || !hasKnownWeight(row.progressMetric, row.weight, sets.length > 0)) continue;
    const value = row.progressMetric === "reps" ? row.reps : row.weight;
    const existing = grouped.get(row.exerciseId);

    if (!existing) {
      grouped.set(row.exerciseId, {
        name: row.name,
        description: row.description ?? "",
        progressMetric: row.progressMetric,
        currentValue: value,
        currentWeight: row.weight,
        currentReps: row.reps,
        bestValue: value,
        bestWeight: row.weight,
        bestReps: row.reps,
        entriesCount: 1,
        points: [
          {
            workoutId: row.workoutId,
            workoutType: row.workoutType,
            dateCompleted: row.dateCompleted,
            value,
            weight: row.weight,
            reps: row.reps,
          },
        ],
      });
      continue;
    }

    existing.points.push({
      workoutId: row.workoutId,
      workoutType: row.workoutType,
      dateCompleted: row.dateCompleted,
      value,
      weight: row.weight,
      reps: row.reps,
    });
    existing.description = existing.description || row.description || "";
    existing.currentValue = value;
    existing.currentWeight = row.weight;
    existing.currentReps = row.reps;

    if (value > existing.bestValue) {
      existing.bestValue = value;
      existing.bestWeight = row.weight;
      existing.bestReps = row.reps;
    }

    existing.entriesCount += 1;
  }

  return Array.from(grouped.values()).sort((a, b) => a.name.localeCompare(b.name));
}
