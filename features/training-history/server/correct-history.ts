"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { postgres } from "@/db";
import { hasWorkoutAccess } from "@/features/auth/server-session";
import { workoutSetLogSchema } from "@/features/workouts/schemas";

import { correctExercise, correctWorkoutDate } from "./history-sql";

const id = z.number().int().positive().max(2_147_483_647);
const revision = z.number().int().nonnegative().max(2_147_483_646);
const exerciseCorrection = z.object({
  id,
  revision,
  exerciseId: id,
  hasWarmup: z.boolean(),
  sets: z.array(workoutSetLogSchema.omit({ completed: true }).extend({
    reps: z.number().int().positive().max(10_000),
  })).min(1).max(100),
}).refine((input) => new Set(input.sets.map((set) => set.setIndex)).size === input.sets.length);
const dateCorrection = z.object({
  id,
  revision,
  dateCompleted: z.string().datetime({ offset: true }).refine((value) => Number.isFinite(Date.parse(value))),
});

async function applyCorrection(query: string, values: unknown[]) {
  try {
    const result = await postgres(query, values);
    if (result.length === 0) return { ok: false, error: "This entry changed. Reload the page and try again." } as const;
  } catch (error) {
    console.error("History correction failed", error instanceof Error ? error.name : "unknown");
    return { ok: false, error: "Could not save the correction." } as const;
  }

  for (const path of ["/", "/history", "/progress"]) revalidatePath(path);
  revalidatePath("/workouts/[type]", "page");
  return { ok: true } as const;
}

export async function correctHistoryExercise(input: unknown) {
  if (!await hasWorkoutAccess()) return { ok: false, error: "Sign in again to edit history." } as const;
  const result = exerciseCorrection.safeParse(input);
  if (!result.success) return { ok: false, error: "Enter valid sets and choose an exercise." } as const;

  const { id, revision, exerciseId, sets, hasWarmup } = result.data;
  return applyCorrection(correctExercise, [id, revision, exerciseId, JSON.stringify(sets), hasWarmup]);
}

export async function correctHistoryDate(input: unknown) {
  if (!await hasWorkoutAccess()) return { ok: false, error: "Sign in again to edit history." } as const;
  const result = dateCorrection.safeParse(input);
  if (!result.success) return { ok: false, error: "Enter a valid completion date." } as const;

  const { id, revision, dateCompleted } = result.data;
  return applyCorrection(correctWorkoutDate, [id, revision, dateCompleted]);
}
