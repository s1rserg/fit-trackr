import "server-only";

import { db } from "@/db";

export async function getWorkoutHistory() {
  return db.query.workouts.findMany({
    orderBy: (workout, { desc }) => [desc(workout.dateCompleted), desc(workout.id)],
    with: {
      performedExercises: {
        orderBy: (performedExercise, { asc }) => [asc(performedExercise.orderIndex), asc(performedExercise.id)],
        with: {
          exercise: true,
          recovery: true,
          sets: { orderBy: (set, { asc }) => [asc(set.setIndex)] },
        },
      },
    },
  });
}


export async function getHistoryExerciseOptions() {
  return db.query.exercises.findMany({
    columns: { id: true, name: true, progressMetric: true },
    orderBy: (exercise, { asc }) => [asc(exercise.name)],
  });
}
