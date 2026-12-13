"use client";

import { useState, useEffect, useRef } from "react";
import { useWatch } from "react-hook-form";
import { Check, ChevronRight, History, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { useTimerActions } from "@/components/timer-context";
import { loggedSets, sessionSets, suggestedSet } from "@/features/workouts/domain/set-logger";
import { WORKOUT_METADATA } from "@/features/workouts/constants";
import type { WorkoutSetLog } from "@/features/workouts/types";
import {
  EditableDescription,
  ExerciseHistorySheet,
  MachineBusyModal,
  OverloadDeltaBadge,
  WorkoutLiveSummary,
} from "./components";
import { SetControl } from "./components/set-controls";
import { SessionTimer } from "./components/session-timer";
import { QuickEntry } from "./components/quick-entry";
import type { ActiveWorkoutFormProps } from "./types";
import { useActiveWorkoutForm } from "./use-active-workout-form";

const describe = (set: WorkoutSetLog) => (set.weight ? `${set.weight} × ${set.reps}` : `${set.reps} reps`);
type Values = { weight: string; reps: string };

export function ActiveWorkoutForm({ workout }: ActiveWorkoutFormProps) {
  const { exerciseCards, form, error, isPending, handleCancelWorkout, handleClearSession, onSubmit } =
    useActiveWorkoutForm(workout);
  const exercises = useWatch({ control: form.control, name: "exercises" });
  const timer = useTimerActions();
  const [selected, select] = useState<number | null>(null);
  const [review, setReview] = useState(false);
  const [panel, setPanel] = useState<"history" | "busy" | "quick" | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [editing, edit] = useState<number | null>(null);
  const [values, setValues] = useState<Values | null>(null);
  const [rest, setRest] = useState(90);
  const [step, setStep] = useState(2.5);
  const clear = useRef<HTMLDialogElement>(null);
  const counts = exercises.map((e) => loggedSets(e.setLogs).length);
  const next = exercises.findIndex((e, i) => counts[i] < e.targetSets);
  const i = selected ?? Math.max(0, next);
  const card = exerciseCards[i];
  const current = exercises[i];
  const preferenceKey = `fittrackr:preferences:${card?.exerciseId}`;
  useEffect(() => {
    timer.setCurrentExercise(card?.name ?? null);
    return () => timer.setCurrentExercise(null);
  }, [card?.name, timer]);
  useEffect(() => {
    const [seconds, increment] = (localStorage.getItem(preferenceKey) ?? "").split("/").map(Number);
    setRest([0, 60, 90, 120, 150, 180].includes(seconds) && increment ? seconds : 90);
    setStep([0.5, 1, 1.25, 2, 2.5, 5, 10].includes(increment) ? increment : 2.5);
  }, [preferenceKey]);
  function preferences(seconds: number, increment: number) {
    setRest(seconds);
    setStep(increment);
    localStorage.setItem(preferenceKey, `${seconds}/${increment}`);
  }
  if (!current || !card)
    return (
      <main>
        No exercises found.{" "}
        <button className="ft-link" onClick={handleCancelWorkout}>
          Go back
        </button>
      </main>
    );
  const sets = loggedSets(current.setLogs);
  const n = sets.length;
  const done = n >= current.targetSets;
  const total = counts.reduce((a, b) => a + b, 0);
  const target = exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const path = `exercises.${i}` as const;
  const suggested = editing === null ? suggestedSet(card, sets) : sets[editing];
  const entry = values ?? { weight: String(suggested.weight), reps: String(suggested.reps) };
  const reps = Number(entry.reps),
    weight = Number(entry.weight.replace(",", "."));
  const valid =
    /^\d+$/.test(entry.reps) &&
    reps > 0 &&
    reps <= 10000 &&
    /^\d+([.,]\d+)?$/.test(entry.weight) &&
    weight <= 100000;
  const quickText = current.inputError
    ? (current.rawInput ?? "")
    : [
        current.hasWarmup ? "R" : "",
        ...sets.map((s) => `${s.weight}x${s.reps}`),
        current.note ? `| ${current.note}` : "",
      ]
        .filter(Boolean)
        .join(" ");
  function resetInput() {
    edit(null);
    setValues(null);
    setPanel(null);
  }
  function go(index: number, summary = false) {
    resetInput();
    select(index);
    setReview(summary);
    setShowNote(false);
    window.scrollTo(0, 0);
  }
  function update(logs: WorkoutSetLog[], note = current.note, hasWarmup = current.hasWarmup, rawInput = "") {
    form.setValue(
      path,
      {
        ...current,
        setLogs: sessionSets(current.targetSets, logs),
        rawInput,
        inputError: "",
        note,
        hasWarmup,
      },
      { shouldDirty: true },
    );
    select(i);
    resetInput();
  }
  function save() {
    if (!valid) return;
    const updated = [...sets];
    updated[editing ?? n] = { weight, reps, completed: true, setIndex: (editing ?? n) + 1 };
    update(updated);
    if (editing === null && rest) {
      timer.setIsMinimized(true);
      timer.startPreset(rest);
    }
  }
  function remove(index: number) {
    update(sets.filter((_, j) => j !== index));
    if (index === n - 1) timer.closeTimer();
  }
  const last = card.previousSets[editing ?? n];
  const base = card.setLogs[0];
  const previous = card.previousSets;
  const lastSummary =
    previous.length && previous.every((s) => s.weight === previous[0].weight)
      ? (previous[0].weight ? previous[0].weight + " kg · " : "") +
        previous.map((s) => s.reps).join(" / ") +
        " reps"
      : previous.map(describe).join(" / ");
  const completeIds = new Set(exercises.filter((e, j) => counts[j] >= e.targetSets).map((e) => e.exerciseId));
  return (
    <fieldset disabled={isPending} className="min-w-0 w-full pb-40 tabular-nums">
      <header className="ft-row">
        <Brand />
        <button
          aria-label="Save draft and exit"
          className="grid size-11 place-items-center"
          onClick={handleCancelWorkout}
        >
          <X size={20} />
        </button>
      </header>
      <div className="ft-row mt-2">
        <h2 className="text-lg">{WORKOUT_METADATA[workout.type].title}</h2>
        <span className="text-sm text-muted-foreground">
          {total} / {target} sets
        </span>
        <button className="ft-key" onClick={() => go(i, !review)}>
          {review ? "Back" : "Review"}
        </button>
      </div>
      <div className="mt-3 mb-6 flex gap-1">
        {exercises.map((e, j) => (
          <div key={j} className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-primary"
              style={{ width: Math.min(100, (counts[j] / e.targetSets) * 100) + "%" }}
            />
          </div>
        ))}
      </div>
      {review ? (
        <>
          <h1 className="text-3xl">Session review</h1>
          <WorkoutLiveSummary control={form.control} totalExercisesCount={exercises.length} />
        </>
      ) : (
        <>
          <div className="ft-row">
            <span className="ft-label text-primary">
              Exercise {i + 1} / {exercises.length}
            </span>
            <span className="text-sm text-muted-foreground">Target · {card.targetReps} reps</span>
          </div>
          <h1 className="mt-1 text-[clamp(26px,8vw,34px)] leading-tight">{card.name}</h1>
          <div className="ft-row mb-3 text-sm text-muted-foreground">
            <span>
              {card.previousSets.length
                ? "Last · " + lastSummary
                : card.previousWorkoutDate && base
                  ? "Last · " + describe(base)
                  : "First session"}
            </span>
            <button className="ft-link flex items-center gap-1" onClick={() => setPanel("history")}>
              <History size={16} />
              History
            </button>
          </div>
          {card.note && (
            <p className="mb-3 break-words text-sm text-muted-foreground">Last note · {card.note}</p>
          )}
          {current.inputError && (
            <p className="text-amber-300">
              Check your previous entry.{" "}
              <button className="ft-link" onClick={() => setPanel("quick")}>
                Fix entry
              </button>
            </p>
          )}
          {panel === "quick" ? (
            <QuickEntry
              initial={quickText}
              weight={card.progressMetric === "reps" ? 0 : (sets.at(-1)?.weight ?? (base?.weight || null))}
              onCancel={() => setPanel(null)}
              onApply={update}
            />
          ) : (
            <>
              <section className="athletic-card rounded-[20px] p-4">
                <div className="ft-row flex-wrap">
                  <strong className="ft-title text-primary">
                    {editing !== null
                      ? `Edit set ${editing + 1}`
                      : done
                        ? "Complete"
                        : `Set ${n + 1} of ${card.targetSets}`}
                  </strong>
                  {last && (
                    <span className="text-sm text-muted-foreground">Last time · {describe(last)}</span>
                  )}
                  <OverloadDeltaBadge
                    currentSets={sets}
                    previousSets={card.previousSets}
                    previousWeight={base?.weight ?? 0}
                    previousReps={base?.reps ?? 0}
                  />
                </div>
                {(!done || editing !== null) && (
                  <>
                    {(card.progressMetric === "weight" || suggested.weight > 0) && (
                      <SetControl
                        label="kg"
                        step={step}
                        value={entry.weight}
                        onChange={(weight) => setValues({ ...entry, weight })}
                      />
                    )}
                    <SetControl
                      label="Reps"
                      step={1}
                      value={entry.reps}
                      onChange={(reps) => setValues({ ...entry, reps })}
                    />
                    {!valid && (
                      <p role="alert" className="text-amber-300">
                        Check weight and enter whole reps above zero.
                      </p>
                    )}
                  </>
                )}
                {n > 0 && (
                  <div className="mt-4 flex flex-wrap gap-x-4 border-t pt-1">
                    {sets.map((s, j) => (
                      <button
                        key={j}
                        className="flex min-h-11 items-center gap-1 text-sm"
                        aria-label={`Edit set ${j + 1}, ${describe(s)}`}
                        onClick={() => {
                          edit(j);
                          setValues(null);
                        }}
                      >
                        <Check size={15} className="text-primary" />
                        {describe(s)}
                      </button>
                    ))}
                  </div>
                )}
                {editing !== null && (
                  <div className="ft-row">
                    <button className="ft-link" onClick={resetInput}>
                      Cancel edit
                    </button>
                    <button className="min-h-11 text-rose-300" onClick={() => remove(editing)}>
                      Remove set
                    </button>
                  </div>
                )}
              </section>
              <div className="ft-row">
                <button className="ft-link" onClick={() => setShowNote(!showNote)}>
                  {current.note ? "Note" : "+ Note"}
                </button>
                <button className="ft-link" onClick={() => setPanel("quick")}>
                  Quick entry
                </button>
                <button className="ft-link" onClick={() => setPanel("busy")}>
                  Station busy?
                </button>
              </div>
              {(showNote || current.note) && (
                <input
                  aria-label="Exercise note"
                  autoFocus={showNote}
                  className="ft-input"
                  maxLength={240}
                  placeholder="Seat position, technique, effort…"
                  value={current.note}
                  onChange={(e) => form.setValue(`${path}.note`, e.target.value, { shouldDirty: true })}
                />
              )}
              <details key={card.exerciseId} className="text-sm text-muted-foreground">
                <summary className="cursor-pointer py-3">
                  Rest {rest ? rest + "s" : "off"} · {current.hasWarmup ? "Warm-up ✓" : "Warm-up"} · Technique
                </summary>
                <div className="ft-row flex-wrap">
                  <label>
                    Rest{" "}
                    <select
                      className="ft-key"
                      value={rest}
                      onChange={(e) => preferences(+e.target.value, step)}
                    >
                      {[0, 60, 90, 120, 150, 180].map((v) => (
                        <option key={v} value={v}>
                          {v ? v + "s" : "Off"}
                        </option>
                      ))}
                    </select>
                  </label>
                  {card.progressMetric === "weight" && (
                    <label>
                      Step{" "}
                      <select
                        className="ft-key"
                        value={step}
                        onChange={(e) => preferences(rest, +e.target.value)}
                      >
                        {[0.5, 1, 1.25, 2, 2.5, 5, 10].map((v) => (
                          <option key={v} value={v}>
                            {v} kg
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <label className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!current.hasWarmup}
                    onChange={(e) =>
                      form.setValue(`${path}.hasWarmup`, e.target.checked, { shouldDirty: true })
                    }
                  />
                  Warm-up completed
                </label>
                <EditableDescription exerciseId={card.exerciseId} initialDescription={card.description} />
              </details>
            </>
          )}
          {panel === "history" && (
            <ExerciseHistorySheet
              isOpen
              onClose={() => setPanel(null)}
              exerciseId={card.exerciseId}
              exerciseName={card.name}
            />
          )}
          {panel === "busy" && (
            <MachineBusyModal
              isOpen
              onClose={() => setPanel(null)}
              currentExerciseIndex={i}
              allExercises={exerciseCards}
              completedExerciseIds={completeIds}
              onJumpToExercise={go}
            />
          )}
        </>
      )}
      <h2 className="ft-label mt-5 mb-2">Workout order</h2>
      {exercises.map((e, j) => (
        <button
          key={e.exerciseId}
          className="ft-row min-h-14 w-full border-t py-2 text-left"
          onClick={() => go(j)}
        >
          <span className={i === j && !review ? "text-primary font-bold" : "font-semibold"}>
            {e.name}
            {review && (
              <span className="block text-sm text-muted-foreground break-words">
                {loggedSets(e.setLogs).map(describe).join(" · ")} {e.note}
              </span>
            )}
            {e.inputError && <span className="block text-amber-300">Fix entry</span>}
          </span>
          <span className="flex shrink-0 items-center text-sm text-muted-foreground">
            {counts[j]} / {e.targetSets}
            <ChevronRight size={16} />
          </span>
        </button>
      ))}
      <button className="mt-6 min-h-11 text-sm text-rose-300" onClick={() => clear.current?.showModal()}>
        Clear session
      </button>
      <dialog ref={clear} className="m-auto w-80 rounded-2xl bg-zinc-900 p-5 text-white backdrop:bg-black/70">
        <h2 className="text-xl">Clear this session?</h2>
        <p className="my-4">This removes all sets and notes in this workout.</p>
        <div className="ft-row">
          <button className="ft-key" onClick={() => clear.current?.close()}>
            Cancel
          </button>
          <button
            className="min-h-11 text-rose-300"
            onClick={() => {
              clear.current?.close();
              handleClearSession();
              timer.closeTimer();
              go(0);
            }}
          >
            Clear session
          </button>
        </div>
      </dialog>
      <footer className="ft-footer">
        <div className="mx-auto max-w-xl">
          {error && (
            <p role="alert" className="text-sm text-amber-300">
              {error}
            </p>
          )}
          <div className="ft-row flex-wrap">
            <SessionTimer />
            {!review && n > 0 && editing === null && !panel && (
              <button
                className="ft-link"
                onClick={() => {
                  const lastSet = sets[n - 1];
                  remove(n - 1);
                  setValues({ weight: String(lastSet.weight), reps: String(lastSet.reps) });
                }}
              >
                Undo set
              </button>
            )}
          </div>
          {review ? (
            <button className="ft-action" disabled={!total || isPending} onClick={() => void onSubmit()}>
              {isPending ? "Saving…" : "Finish workout"}
            </button>
          ) : panel === "quick" ? null : done && editing === null ? (
            <button className="ft-action" onClick={() => (next < 0 ? go(i, true) : go(next))}>
              {next < 0 ? "Review workout" : "Next · " + exercises[next].name}
            </button>
          ) : (
            <button className="ft-action" disabled={!valid || !!current.inputError} onClick={save}>
              {editing === null ? `Log set ${n + 1}` : "Save changes"} <Check size={19} />
            </button>
          )}
        </div>
      </footer>
    </fieldset>
  );
}
