import { z } from "zod";

export const workoutTypeSchema = z.enum(["A", "B", "C"]);
export const progressMetricSchema = z.enum(["weight", "reps"]);

export const workoutSetLogSchema = z.object({
  setIndex: z.number().int().positive().max(100),
  weight: z.number().finite().min(0).max(100_000),
  reps: z.number().int().min(0).max(10_000),
  completed: z.boolean(),
});

export const activeWorkoutExerciseSchema = z.object({
  exerciseId: z.number().int().positive(),
  name: z.string().min(1),
  description: z.string(),
  note: z.string().max(240),
  hasWarmup: z.boolean().optional(),
  rawInput: z.string().max(1000).optional(),
  inputError: z.string().optional(),
  progressMetric: progressMetricSchema,
  targetSets: z.number().int().positive(),
  targetReps: z.string().min(1),
  orderIndex: z.number().int().positive(),
  setLogs: z.array(workoutSetLogSchema).min(1).max(100),
});

export const activeWorkoutSubmissionSchema = z.object({
  clientSessionId: z.string().uuid().optional(),
  type: workoutTypeSchema,
  exercises: z.array(activeWorkoutExerciseSchema).min(1).max(100),
});

export type ActiveWorkoutSubmission = z.infer<typeof activeWorkoutSubmissionSchema>;
