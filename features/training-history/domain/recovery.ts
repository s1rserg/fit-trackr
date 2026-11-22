import { SHORTHAND_WARMUP_TOKENS } from "../../workouts/constants";
import { parseWorkoutEntry } from "../../workouts/domain/workout-entry";

export type HistorySet = { setIndex: number; weight: number; reps: number };
export type RecoveryStatus = "structured" | "reconstructed" | "needs_review" | "summary_only" | "corrected";
export type LegacyExercise = {
  id: number;
  exerciseId: number;
  name: string;
  workoutType: string;
  dateCompleted: string;
  orderIndex: number;
  progressMetric: "weight" | "reps";
  note: string | null;
  weight: number;
  reps: number;
};
export type RecoveryDecision = {
  status: Exclude<RecoveryStatus, "corrected">;
  reason: string;
  sets: HistorySet[];
  hasWarmup: boolean;
};

const warmupTokens = new Set<string>(SHORTHAND_WARMUP_TOKENS);
const numericToken = /^(?:\d+(?:[.,]\d+)?[xXхХ*])?\d+(?:[xXхХ*]\d+)?$/;
const explicitWeight = /^\d+(?:[.,]\d+)?[xXхХ*]/;
const lowFirstCount = /^\d+(?:[.,]\d+)?[xXхХ*][1-6]$/;
const legacySet = /^set (\d+): (\d+(?:[.,]\d+)?) kg x (\d+) \((done|skipped)\)$/i;
const result = (status: RecoveryDecision["status"], reason: string, sets: HistorySet[] = [], hasWarmup = false): RecoveryDecision =>
  ({ status, reason, sets, hasWarmup });

export function recoverExercise(row: LegacyExercise): RecoveryDecision {
  const note = row.note?.trim() ?? "";
  const marker = note.toLowerCase().indexOf("[legacy sets]");
  if (marker >= 0) {
    const sets: HistorySet[] = [];
    const positions = new Set<number>();
    for (const token of note.slice(marker + "[legacy sets]".length).split(";")) {
      const match = token.trim().match(legacySet);
      if (!match) return result("needs_review", "invalid_legacy_set_details");
      const setIndex = Number(match[1]);
      const weight = Number(match[2].replace(",", "."));
      const reps = Number(match[3]);
      if (positions.has(setIndex) || setIndex < 1 || setIndex > 100 || weight > 100_000 || reps > 10_000 ||
        (match[4].toLowerCase() === "done" && reps < 1)) {
        return result("needs_review", "invalid_legacy_set_details");
      }
      positions.add(setIndex);
      if (match[4].toLowerCase() === "done") sets.push({ setIndex, weight, reps });
    }
    return sets.length
      ? result("structured", "legacy_set_details", sets.sort((a, b) => a.setIndex - b.setIndex))
      : result("summary_only", "no_completed_legacy_sets");
  }

  if (!note) return result("summary_only", "no_original_set_input");
  const tokens = note.split("|", 1)[0].trim().split(/\s+/).filter(Boolean);
  let entryEnd = tokens.findIndex((token) => !numericToken.test(token) && !warmupTokens.has(token.toLowerCase()));
  if (entryEnd === -1) entryEnd = tokens.length;
  const input = tokens.slice(0, entryEnd);
  const comment = tokens.slice(entryEnd);
  const values = input.filter((token) => !warmupTokens.has(token.toLowerCase()));
  if (values.length === 0) return result("summary_only", "no_set_sequence");
  if (comment.some((token) => /^\d/.test(token) || /^[xх*]/i.test(token))) {
    return result("needs_review", "ambiguous_input");
  }

  const hasExplicitFirstWeight = explicitWeight.test(values[0]);
  const allReps = values.every((token) => /^\d+$/.test(token));
  const defaultWeight = row.weight > 0 || row.progressMetric === "reps" ? row.weight : null;
  const parsed = parseWorkoutEntry(input.join(" "), defaultWeight);
  const sets = parsed.sets.map(({ setIndex, weight, reps }) => ({ setIndex, weight, reps }));
  if (parsed.error || sets.length === 0) {
    return result("needs_review", defaultWeight === null && !hasExplicitFirstWeight ? "unknown_weight" : "invalid_set_sequence");
  }

  if (lowFirstCount.test(values[0]) || (allReps && values.length >= 2 && Number(values.at(-1)) > 20)) {
    return result("needs_review", "ambiguous_old_shorthand");
  }

  const top = sets.reduce((first, set) => set.weight > first.weight ? set : first);
  if (Math.abs(top.weight - row.weight) > 0.001 || top.reps !== row.reps) {
    return result("needs_review", "stored_summary_disagrees", sets, parsed.hasWarmup);
  }

  if (!hasExplicitFirstWeight && row.progressMetric === "weight") {
    return result("needs_review", "weight_inferred_from_summary", sets, parsed.hasWarmup);
  }

  return result("reconstructed", hasExplicitFirstWeight ? "explicit_weight_in_input" : "bodyweight_reps", sets, parsed.hasWarmup);
}
