import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

import { recoverExercise, type LegacyExercise } from "../../features/training-history/domain/recovery";
import { importRecovery, readUnprocessedHistory } from "../../features/training-history/server/history-sql";

type ExportRow = { source_table: string; payload: string };

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function fromBackup(path: string): LegacyExercise[] {
  const rows = readJson<ExportRow[]>(path);
  const workouts = new Map<number, { type: string; date_completed: string }>();
  const exercises = new Map<number, { name: string; progress_metric: "weight" | "reps" }>();
  for (const row of rows) {
    const data = JSON.parse(row.payload);
    if (row.source_table === "workouts") workouts.set(data.id, data);
    if (row.source_table === "exercises") exercises.set(data.id, data);
  }

  return rows.filter((row) => row.source_table === "performed_exercises").map(({ payload }) => {
    const data = JSON.parse(payload);
    const workout = workouts.get(data.workout_id);
    const exercise = exercises.get(data.exercise_id);
    if (!workout || !exercise) throw new Error(`Missing parent for performed exercise ${data.id}`);
    return {
      id: data.id, exerciseId: data.exercise_id, name: exercise.name, progressMetric: exercise.progress_metric,
      workoutType: workout.type, dateCompleted: workout.date_completed, orderIndex: data.order_index,
      note: data.note, weight: data.weight, reps: data.reps,
    };
  });
}

function matchOldExport(rows: LegacyExercise[]) {
  type OldWorkout = { id: number; type: string; date_completed: string };
  type OldExercise = { id: number; name: string };
  type OldLog = { id: number; workout_id: number; exercise_id: number; order_index: number; weight: number; reps: number; note: string | null };
  const workouts = new Map(readJson<OldWorkout[]>("old_data/workouts.json").map((x) => [x.id, x]));
  const exercises = new Map(readJson<OldExercise[]>("old_data/exercises.json").map((x) => [x.id, x]));
  const key = (type: string, date: string, name: string) => JSON.stringify([type, Date.parse(date), name.toLowerCase().trim()]);
  const old = new Map<string, OldLog[]>();
  for (const log of readJson<OldLog[]>("old_data/performed_exercises.json")) {
    const workout = workouts.get(log.workout_id);
    const exercise = exercises.get(log.exercise_id);
    if (!workout || !exercise) continue;
    const match = key(workout.type, workout.date_completed, exercise.name);
    old.set(match, [...(old.get(match) ?? []), log]);
  }

  return rows.map((row) => {
    const candidates = old.get(key(row.workoutType, row.dateCompleted, row.name)) ?? [];
    const matches = candidates.filter((candidate) => candidate.order_index === row.orderIndex);
    const match = candidates.length === 1 ? candidates[0] : matches.length === 1 ? matches[0] : undefined;
    const agreed = match && match.weight === row.weight && match.reps === row.reps &&
      (match.note?.trim() ?? "") === (row.note?.trim() ?? "");
    return { row, prior: match ? { ...match, agrees: Boolean(agreed) } : null };
  });
}

async function main() {
  const [mode, path] = process.argv.slice(2);
  if (!["--backup", "--database", "--apply"].includes(mode) || (mode === "--backup") !== Boolean(path)) {
    throw new Error("Usage: recover-history --backup <export.json> | --database | --apply");
  }

  const url = process.env.DATABASE_URL;
  if (mode !== "--backup" && !url) throw new Error("Set DATABASE_URL to the intended PostgreSQL branch.");
  const sql = mode === "--backup" ? null : neon(url!);
  const rows = sql ? await sql(readUnprocessedHistory) as LegacyExercise[] : fromBackup(path);
  const decisions = matchOldExport(rows).map(({ row, prior }) => {
    const decision = recoverExercise(row);
    if (prior && !prior.agrees) {
      return {
        row, prior,
        decision: { ...decision, status: "needs_review" as const, reason: "older_export_disagrees" },
      };
    }
    return { row, prior, decision };
  });

  const counts: Record<string, number> = {};
  const months: Record<string, number> = {};
  for (const { row, decision } of decisions) {
    counts[decision.status] = (counts[decision.status] ?? 0) + 1;
    const month = new Date(row.dateCompleted).toISOString().slice(0, 7);
    months[month] = (months[month] ?? 0) + 1;
  }

  const applied = mode === "--apply" && sql && decisions.length > 0 ? await sql(importRecovery, [
    JSON.stringify(decisions.map(({ row, decision }) => ({
      ...row, ...decision, exercise_id: row.exerciseId, workout_type: row.workoutType,
      date_completed: row.dateCompleted, order_index: row.orderIndex, has_warmup: decision.hasWarmup,
    }))),
  ]) : [];
  console.log(JSON.stringify({
    mode, count: rows.length, counts, months,
    oldExportMatches: decisions.filter(({ prior }) => prior).length,
    zeroWeightWeightedExercises: rows.filter((row) => row.weight === 0 && row.progressMetric === "weight").length,
    applied, entries: decisions,
  }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "History recovery failed.");
  process.exitCode = 1;
});
