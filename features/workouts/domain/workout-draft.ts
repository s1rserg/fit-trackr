import type { ActiveWorkoutExercise } from "../types";
import { activeWorkoutSubmissionSchema, type ActiveWorkoutSubmission } from "../schemas";

export const WORKOUT_DRAFT_VERSION = 1;

export function decodeWorkoutDraft(raw: string, type: ActiveWorkoutSubmission["type"]) {
  try {
    const input: unknown = JSON.parse(raw);
    if (!input || typeof input !== "object") return null;
    if ("draftVersion" in input && input.draftVersion !== WORKOUT_DRAFT_VERSION) return null;
    const draft = activeWorkoutSubmissionSchema.safeParse(input);
    if (!draft.success || draft.data.type !== type) return null;

    return {
      ...draft.data,
      exercises: draft.data.exercises.map((exercise) => exercise.rawInput === undefined
        ? { ...exercise, rawInput: exercise.note }
        : exercise),
    };
  } catch {
    return null;
  }
}

export function getDraftExerciseCards(
  draft: ActiveWorkoutSubmission,
  catalog: ActiveWorkoutExercise[],
): ActiveWorkoutExercise[] {
  const currentById = new Map(catalog.map((exercise) => [exercise.exerciseId, exercise]));
  return draft.exercises.map((exercise) => {
    const current = currentById.get(exercise.exerciseId);
    return {
      ...exercise,
      note: current?.note ?? "",
      previousSets: current?.previousSets ?? [],
      previousHasWarmup: current?.previousHasWarmup ?? false,
      previousWorkoutDate: current?.previousWorkoutDate ?? null,
      setLogs: current?.setLogs ?? exercise.setLogs,
    };
  });
}
