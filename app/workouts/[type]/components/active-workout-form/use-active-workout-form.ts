"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useTimerActions } from "@/components/timer-context";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  activeWorkoutSubmissionSchema,
  type ActiveWorkoutSubmission,
} from "@/features/workouts/schemas";
import type { SaveWorkoutSessionResult } from "@/features/workouts/server/types";
import { decodeWorkoutDraft, getDraftExerciseCards } from "@/features/workouts/domain/workout-draft";
import type { ActiveWorkoutData } from "@/features/workouts/types";
import { rememberCompletedWorkout } from "@/features/workouts/completed-workout-storage";
import { ROUTES } from "@/features/workouts/constants";

import {
  clearActiveWorkoutDraft,
  readActiveWorkoutDraft,
  writeActiveWorkoutDraft,
} from "./storage";

export function useActiveWorkoutForm(workout: ActiveWorkoutData) {
  const router = useRouter();
  const {closeTimer}=useTimerActions();
  const [exerciseCards, setExerciseCards] = useState(workout.exercises);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const draftRestoredRef = useRef(false);
  const draftClosedRef = useRef(false);
  const preserveInvalidDraft = useRef(false);

  const emptySession: ActiveWorkoutSubmission = {
    type: workout.type,
    exercises: workout.exercises.map((exercise) => ({
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      description: exercise.description,
      note: "",
      rawInput: "",
      hasWarmup: false,
      inputError: "",
      progressMetric: exercise.progressMetric,
      targetSets: exercise.targetSets,
      targetReps: exercise.targetReps,
      orderIndex: exercise.orderIndex,
      setLogs: exercise.setLogs.map((setLog) => ({
        setIndex: setLog.setIndex,
        weight: setLog.weight,
        reps: 0,
        completed: false,
      })),
    })),
  };
  const emptyDraft = JSON.stringify(emptySession);
  const form = useForm<ActiveWorkoutSubmission>({
    resolver: zodResolver(activeWorkoutSubmissionSchema),
    defaultValues: emptySession,
  });

  // Restore saved draft on mount
  useEffect(() => {
    if (draftRestoredRef.current) {
      return;
    }

    draftRestoredRef.current = true;

    const rawDraft = readActiveWorkoutDraft(workout.type);
    if (!rawDraft) {
      return;
    }

    const draft = decodeWorkoutDraft(rawDraft, workout.type);
    if (draft) {
      form.reset(draft);
      setExerciseCards(getDraftExerciseCards(draft, workout.exercises));
    } else {
      preserveInvalidDraft.current = true;
      setError("This saved draft could not be loaded. Use Clear session to start a new workout.");
    }
  }, [form, workout.type, workout.exercises]);

  const saveDraft = useCallback(() => {
    if (draftClosedRef.current || preserveInvalidDraft.current) return;

    const currentValues = form.getValues();
    if (currentValues.type !== workout.type) return;

    if (JSON.stringify(currentValues) === emptyDraft) {
      clearActiveWorkoutDraft(workout.type);
    } else {
      writeActiveWorkoutDraft(workout.type, currentValues);
    }
  }, [emptyDraft, form, workout.type]);

  // Save changes to localStorage on input and on leaving/unmount
  useEffect(() => {
    let timeoutId: NodeJS.Timeout | null = null;
    const subscription = form.watch(() => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(saveDraft, 300);
    });

    window.addEventListener("pagehide", saveDraft);
    window.addEventListener("visibilitychange", saveDraft);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      subscription.unsubscribe();
      window.removeEventListener("pagehide", saveDraft);
      window.removeEventListener("visibilitychange", saveDraft);
      saveDraft();
    };
  }, [form, saveDraft]);

  const handleClearSession = () => {
    if (isPending || draftClosedRef.current) return;
    preserveInvalidDraft.current = false;
    form.reset(emptySession);
    setExerciseCards(workout.exercises);
    clearActiveWorkoutDraft(workout.type);
    setError(null);
  };

  const onSubmit = form.handleSubmit((values) => {
    if (preserveInvalidDraft.current) {
      setError("Clear the unreadable draft before saving a new workout.");
      return;
    }
    if (values.exercises.some((exercise) => exercise.inputError)) {
      setError("Fix the invalid set entry before finishing.");
      return;
    }

    const totalExercises = values.exercises.length;
    const completedCount = values.exercises.filter((ex) => {
      const targetSets = ex.targetSets || 3;
      const completedSets = ex.setLogs ? ex.setLogs.filter((s) => s.completed && s.reps > 0) : [];
      return completedSets.length >= targetSets;
    }).length;

    if (completedCount < totalExercises) {
      const confirmed = window.confirm(
        `You've only completed ${completedCount} of ${totalExercises} exercises. Are you sure you want to finish? Did you forget any exercises?`,
      );
      if (!confirmed) {
        return;
      }
    }

    setError(null);

    const clientSessionId = form.getValues("clientSessionId") ?? crypto.randomUUID();
    form.setValue("clientSessionId", clientSessionId);
    const submission = { ...values, clientSessionId };
    startTransition(async () => {
      writeActiveWorkoutDraft(workout.type, submission);
      if (!navigator.onLine) {
        setError("You are offline. Your workout is saved on this device; reconnect and tap Finish Workout again.");
        return;
      }
      let result: SaveWorkoutSessionResult;
      try {
        const response = await fetch("/api/workout-sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(submission),
        });
        if (response.redirected) {
          setError("Sign in again before syncing this workout. Your draft is saved on this device.");
          return;
        }
        result = await response.json() as SaveWorkoutSessionResult;
      } catch {
        setError("Could not reach the server. Your workout is saved on this device; reconnect and try again.");
        return;
      }

      if (!result.success) {
        setError(result.error);
        return;
      }

      draftClosedRef.current = true;
      closeTimer();
      clearActiveWorkoutDraft(workout.type);
      rememberCompletedWorkout(result.workout);
      navigator.serviceWorker?.controller?.postMessage({ type: "CACHE_WORKOUTS" });

      try {
        router.push(ROUTES.HISTORY);
        router.refresh();
      } catch (submissionError) {
        setError(
          submissionError instanceof Error
            ? submissionError.message
            : "Unable to save workout.",
        );
      }
    });
  }, () => setError("Check your set values and comment length before finishing."));

  // Tapping the X button leaves the workout and saves your progress (does not delete it)
  const handleCancelWorkout = () => {
    saveDraft();
    window.location.href = ROUTES.HOME;
  };

  return {
    exerciseCards,
    error,
    form,
    handleCancelWorkout,
    handleClearSession,
    isPending,
    onSubmit,
  };
}
