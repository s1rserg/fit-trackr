import "server-only";

import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { workouts } from "@/db/schema";
import type { CompletedWorkout } from "../domain/completed-workout";

export async function insertCompletedWorkout(
  workout: CompletedWorkout,
  clientSessionId: string | undefined,
) {
  const payload = JSON.stringify(workout.exercises);
  const hash = clientSessionId
    ? createHash("sha256").update(JSON.stringify(workout)).digest("hex")
    : null;

  // A single PostgreSQL statement commits the entire aggregate with Neon HTTP.
  const result = await db.execute<{ date_completed: string }>(sql`
    WITH new_workout AS (
      INSERT INTO public.workouts (type, client_session_id, submission_hash)
      VALUES (${workout.type}, ${clientSessionId ?? null}::uuid, ${hash})
      ON CONFLICT (client_session_id) DO NOTHING
      RETURNING id, date_completed
    ), exercise_input AS (
      SELECT * FROM jsonb_to_recordset(${payload}::jsonb) AS input(
        exercise_id int, order_index int, note text, raw_input text,
        weight real, reps int, has_warmup boolean, sets jsonb
      )
    ), new_exercises AS (
      INSERT INTO public.performed_exercises
        (workout_id, exercise_id, order_index, note, raw_input, weight, reps, has_warmup)
      SELECT w.id, e.exercise_id, e.order_index, e.note, e.raw_input, e.weight, e.reps, e.has_warmup
      FROM new_workout w CROSS JOIN exercise_input e
      RETURNING id, order_index
    ), new_sets AS (
      INSERT INTO public.workout_sets (performed_exercise_id, set_index, weight, reps)
      SELECT e.id, s.set_index, s.weight, s.reps
      FROM new_exercises e JOIN exercise_input i USING (order_index)
      CROSS JOIN LATERAL jsonb_to_recordset(i.sets) AS s(set_index int, weight numeric, reps int)
    )
    SELECT date_completed::text FROM new_workout
  `);

  const insertedDate = result.rows[0]?.date_completed;
  if (insertedDate) return new Date(insertedDate);
  if (!clientSessionId) throw new Error("Workout insert did not return a row");

  // A new statement can see a concurrent insert that won the unique-key race.
  const existing = await db.query.workouts.findFirst({
    columns: { dateCompleted: true, submissionHash: true },
    where: eq(workouts.clientSessionId, clientSessionId),
  });

  return existing?.submissionHash === hash ? existing.dateCompleted : null;
}
