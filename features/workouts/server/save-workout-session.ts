"use server";

import { revalidatePath } from "next/cache";

import { hasWorkoutAccess } from "@/features/auth/server-session";

import {
  activeWorkoutSubmissionSchema,
} from "@/features/workouts/schemas";
import { prepareCompletedWorkout } from "../domain/completed-workout";
import { insertCompletedWorkout } from "./insert-completed-workout";
import type { SaveWorkoutSessionResult } from "./types";

export async function saveWorkoutSession(
  input: unknown,
): Promise<SaveWorkoutSessionResult> {
  if (!await hasWorkoutAccess()) return { success: false, error: "Sign in again to save the workout." };

  const parsed = activeWorkoutSubmissionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid workout payload.",
    };
  }

  const result = prepareCompletedWorkout(parsed.data);
  if (!result.ok) return { success: false, error: result.error };

  try {
    const completedAt = await insertCompletedWorkout(result.workout, parsed.data.clientSessionId);
    if (!completedAt) {
      return { success: false, error: "This session was already saved with different sets." };
    }

    revalidatePath("/");
    revalidatePath("/history");
    revalidatePath("/progress");
    revalidatePath(`/workouts/${parsed.data.type}`);

    return {
      success: true,
      workout: {
        type: parsed.data.type,
        dateCompleted: completedAt.toISOString(),
      },
    };
  } catch {
    return {
      success: false,
      error: "Unable to save workout right now.",
    };
  }
}
