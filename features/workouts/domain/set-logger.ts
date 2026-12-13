import type { ActiveWorkoutExercise, WorkoutSetLog } from "../types";

export function loggedSets(sets: WorkoutSetLog[]) {
  return sets.filter((s) => s.completed && s.reps > 0);
}

export function suggestedSet(exercise: ActiveWorkoutExercise, logged: WorkoutSetLog[]) {
  const previous = exercise.previousSets[logged.length];
  const fallback = exercise.setLogs[0];
  const last = logged.at(-1);
  // Follow a previous ramp unless the user changed today's working weight.
  const changed = last && last.weight !== exercise.previousSets[logged.length - 1]?.weight;
  return {
    weight:
      exercise.progressMetric === "reps"
        ? 0
        : changed
          ? last.weight
          : (previous?.weight ?? last?.weight ?? fallback?.weight ?? 0),
    reps: previous?.reps || last?.reps || fallback?.reps || 1,
  };
}

export function sessionSets(target: number, logged: Pick<WorkoutSetLog, "weight" | "reps">[]) {
  return Array.from({ length: Math.max(target, logged.length) }, (_, i) => ({
    setIndex: i + 1,
    weight: logged[i]?.weight ?? 0,
    reps: logged[i]?.reps ?? 0,
    completed: i < logged.length,
  }));
}
