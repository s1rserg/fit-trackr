import "server-only";

import type { WorkoutType } from "@/features/workouts/constants";
import type { ActiveWorkoutData } from "@/features/workouts/types";
import { getDefaultRepsValue } from "@/features/workouts/utils";

import { getLastPerformanceByExerciseIds } from "@/features/training-history/server/get-last-performance-by-exercise-ids";
import { getWorkoutTemplate } from "@/features/templates/server/get-workout-template";

export async function getActiveWorkoutData(type: WorkoutType): Promise<ActiveWorkoutData> {
  const templateItems = await getWorkoutTemplate(type);

  const previousPerformance = await getLastPerformanceByExerciseIds(
    templateItems.map((item) => item.exerciseId).filter((id) => id > 0),
  );

  return {
    type,
    exercises: templateItems.map((item) => {
      const prev = previousPerformance.get(item.exerciseId);
      const initialWeight = prev?.weight ?? 0;
      const initialReps = prev?.reps ?? getDefaultRepsValue(item.targetReps);

      return {
        exerciseId: item.exerciseId,
        name: item.name,
        description: item.description ?? "",
        note: prev?.note ?? "",
        progressMetric: item.progressMetric,
        targetSets: item.targetSets,
        targetReps: item.targetReps,
        orderIndex: item.orderIndex,
        previousHasWarmup: prev?.hasWarmup ?? false,
        previousSets: prev?.sets ?? [],
        previousWorkoutDate: prev?.workoutDate ?? null,
        setLogs: Array.from({ length: item.targetSets }, (_, setIdx: number) => ({
          setIndex: setIdx + 1,
          weight: initialWeight,
          reps: initialReps,
          completed: false,
        })),
      };
    }),
  };
}
