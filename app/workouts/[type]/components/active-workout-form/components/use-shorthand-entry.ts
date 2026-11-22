"use client";

import { useMemo } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";

import { parseWorkoutEntry, setChips } from "@/features/workouts/domain/workout-entry";
import type { ActiveWorkoutSubmission } from "@/features/workouts/schemas";
import type { ActiveWorkoutExercise } from "@/features/workouts/types";

export function useShorthandEntry(
  exercise: ActiveWorkoutExercise,
  exerciseIndex: number,
  form: UseFormReturn<ActiveWorkoutSubmission>,
) {
  const path = `exercises.${exerciseIndex}` as const;
  const currentSetLogs = useWatch({ control: form.control, name: `${path}.setLogs` }) ?? [];
  const rawText = useWatch({ control: form.control, name: `${path}.rawInput` }) ?? "";
  const inputError = useWatch({ control: form.control, name: `${path}.inputError` });
  const { targetSets, previousSets, previousHasWarmup } = exercise;
  const previousWeight = exercise.setLogs[0]?.weight ?? 0;
  const previousReps = exercise.setLogs[0]?.reps ?? 0;
  const defaultWeight = previousWeight > 0 || exercise.progressMetric === "reps" ? previousWeight : null;
  const completed = currentSetLogs.filter((set) => set.completed && set.reps > 0);
  const entry = useMemo(() => parseWorkoutEntry(rawText, defaultWeight), [rawText, defaultWeight]);

  const previous = previousSets?.length ? { sets: previousSets, chips: setChips(previousSets, previousHasWarmup) } : null;

  function handleTextChange(newText: string) {
    const next = parseWorkoutEntry(newText, defaultWeight);
    const dirty = { shouldDirty: true };
    form.setValue(`${path}.rawInput`, newText, dirty);
    form.setValue(`${path}.note`, next.note, dirty);
    form.setValue(`${path}.hasWarmup`, next.hasWarmup, dirty);
    form.setValue(`${path}.inputError`, next.error ?? "", dirty);
    form.setValue(`${path}.setLogs`, Array.from(
      { length: Math.max(next.sets.length, targetSets) },
      (_, index) => next.sets[index] ?? {
        setIndex: index + 1, weight: previousWeight, reps: 0, completed: false,
      },
    ), dirty);
  }

  function handleToggleComplete(checked: boolean) {
    if (checked && (inputError || (defaultWeight === null && completed.length === 0))) {
      form.setValue(`${path}.inputError`, inputError || "Enter the weight before marking sets done.", { shouldDirty: true });
      return;
    }

    const paddingWeight = completed.at(-1)?.weight ?? previousWeight;
    const updated = currentSetLogs.map((set) => ({
      ...set,
      weight: checked && !set.completed ? paddingWeight : set.weight,
      completed: checked,
      reps: checked && set.reps === 0 ? previousReps || 10 : set.reps,
    }));
    form.setValue(`${path}.setLogs`, updated, { shouldDirty: true, shouldTouch: true });
  }

  function applyPreviousNote() {
    if (!previous?.sets.length) return;
    const sets = previous.sets.map(({ weight, reps }) => `${weight}x${reps}`).join(" ");
    handleTextChange(previousHasWarmup ? `r ${sets}` : sets);
  }

  return {
    rawText,
    parsed: {
      sets: completed,
      chips: [...entry.chips.filter((chip) => chip.type === "warmup"), ...setChips(completed),
        ...entry.chips.filter((chip) => chip.type === "note")],
    },
    parsedPrevious: previous,
    previousSets: previous?.sets ?? [],
    previousWeight,
    previousReps,
    isCompleted: completed.length >= targetSets,
    fallbackWeight: previousWeight,
    inputError,
    handleTextChange,
    handleToggleComplete,
    applyPreviousNote,
  };
}
