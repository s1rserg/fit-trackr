"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { HistorySet } from "@/features/training-history/domain/recovery";
import { correctHistoryDate, correctHistoryExercise } from "@/features/training-history/server/correct-history";
import { parseWorkoutEntry } from "@/features/workouts/domain/workout-entry";

export type ExerciseOption = { id: number; name: string; progressMetric: "weight" | "reps" };

type ExerciseCorrectionProps = {
  id: number;
  revision: number;
  exerciseId: number;
  options: ExerciseOption[];
  sets: HistorySet[];
  hasWarmup: boolean;
};

export function HistoryExerciseCorrection(props: ExerciseCorrectionProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [exerciseId, setExerciseId] = useState(props.exerciseId);
  const [text, setText] = useState("");
  const [hasWarmup, setHasWarmup] = useState(props.hasWarmup);

  function open() {
    setExerciseId(props.exerciseId);
    setText(props.sets.map((set) => `${set.weight}x${set.reps}`).join(" "));
    setHasWarmup(props.hasWarmup);
    setError("");
    setEditing(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const option = props.options.find((item) => item.id === exerciseId);
    const entry = parseWorkoutEntry(text, option?.progressMetric === "reps" ? 0 : null);
    if (entry.error || !entry.sets.length) {
      setError(entry.error ?? "Enter at least one completed set.");
      return;
    }

    // An unchanged proposal retains original ordinal positions, including skipped set gaps.
    const original = props.sets.map((set) => `${set.weight}x${set.reps}`).join(" ");
    const sets = text === original ? props.sets : entry.sets;
    setError("");
    startTransition(async () => {
      try {
        const result = await correctHistoryExercise({
          id: props.id, revision: props.revision, exerciseId, sets,
          hasWarmup: hasWarmup || entry.hasWarmup,
        });
        if (!result.ok) return setError(result.error);
        setEditing(false);
        router.refresh();
      } catch {
        setError("Could not reach the server. Your changes are still here.");
      }
    });
  }

  if (!editing) {
    return <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={open}>Edit sets</Button>;
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-zinc-700 bg-zinc-950 p-2">
      <label className="block text-xs text-zinc-400">
        Exercise
        <select className="mt-1 block w-full rounded-md border border-zinc-700 bg-zinc-900 p-2 text-sm text-white"
          value={exerciseId} onChange={(event) => setExerciseId(Number(event.target.value))}>
          {props.options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
      </label>
      <label className="block text-xs text-zinc-400">
        Completed sets
        <Input className="mt-1 bg-zinc-900 text-white" value={text} maxLength={1000}
          placeholder="70x10 70x10 65x8" onChange={(event) => setText(event.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-xs text-zinc-400">
        <input type="checkbox" checked={hasWarmup} onChange={(event) => setHasWarmup(event.target.checked)} />
        Warm-up logged
      </label>
      {error && <p role="alert" className="text-xs text-amber-300">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>Confirm sets</Button>
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function localDateTime(date: string) {
  const parsed = new Date(date);
  return new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}

export function HistoryDateCorrection({ id, revision, date }: { id: number; revision: number; date: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (value === localDateTime(date)) {
      setEditing(false);
      return;
    }
    const parsed = new Date(value);
    if (!Number.isFinite(parsed.getTime())) return setError("Enter a valid date.");
    setError("");
    startTransition(async () => {
      try {
        const result = await correctHistoryDate({ id, revision, dateCompleted: parsed.toISOString() });
        if (!result.ok) return setError(result.error);
        setEditing(false);
        router.refresh();
      } catch {
        setError("Could not reach the server. Your changes are still here.");
      }
    });
  }

  if (!editing) {
    return <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => {
      setError("");
      setValue(localDateTime(date));
      setEditing(true);
    }}>Edit date</Button>;
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <label className="text-xs text-zinc-400">
        Completion date and time
        <Input type="datetime-local" className="mt-1 bg-zinc-900 text-white" step={1} required
          value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <Button type="submit" size="sm" disabled={pending}>Save date</Button>
      <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button>
      {error && <p role="alert" className="w-full text-xs text-amber-300">{error}</p>}
    </form>
  );
}
