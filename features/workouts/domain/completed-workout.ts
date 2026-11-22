import type { ActiveWorkoutSubmission } from "../schemas";
import { summarizeCompletedSets } from "../utils";

export function prepareCompletedWorkout(input: ActiveWorkoutSubmission) {
  const exercises = input.exercises
    .map((exercise) => ({
      ...exercise,
      setLogs: exercise.setLogs.filter((set) => set.completed),
    }))
    .filter((exercise) => exercise.setLogs.length > 0)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  if (input.exercises.some((exercise) => exercise.inputError)) {
    return { ok: false, error: "Fix the invalid set entry before finishing." } as const;
  }

  if (!exercises.length) {
    return { ok: false, error: "Complete at least one exercise before finishing the workout." } as const;
  }

  const positions = new Set(exercises.map((exercise) => exercise.orderIndex));
  if (positions.size !== exercises.length || exercises.some(({ setLogs }) =>
    new Set(setLogs.map((set) => set.setIndex)).size !== setLogs.length ||
    setLogs.some((set) => set.reps <= 0)
  )) {
    return { ok: false, error: "Completed sets need positive reps and unique positions." } as const;
  }

  const workout = {
    type: input.type,
    exercises: exercises.map((exercise) => {
      const orderedSets = exercise.setLogs.sort((a, b) => a.setIndex - b.setIndex);
      const summary = summarizeCompletedSets(orderedSets, exercise.progressMetric);
      return {
        exercise_id: exercise.exerciseId,
        order_index: exercise.orderIndex,
        note: exercise.note.trim() || null,
        has_warmup: exercise.hasWarmup ?? false,
        raw_input: exercise.rawInput?.trim() || null,
        weight: summary.weight,
        reps: summary.reps,
        sets: orderedSets.map(({ setIndex, weight, reps }) => ({
          set_index: setIndex, weight, reps,
        })),
      };
    }),
  };
  return { ok: true, workout } as const;
}

export type CompletedWorkout = Extract<ReturnType<typeof prepareCompletedWorkout>, { ok: true }>["workout"];
