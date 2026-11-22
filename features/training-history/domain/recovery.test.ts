import assert from "node:assert/strict";
import test from "node:test";

import { getPerformance, hasKnownWeight } from "./performance";
import { recoverExercise, type LegacyExercise } from "./recovery";

const base: LegacyExercise = {
  id: 1, exerciseId: 2, name: "Leg Press", orderIndex: 1, workoutType: "A",
  dateCompleted: "2026-11-22T00:00:00Z", progressMetric: "weight", note: null, weight: 70, reps: 10,
};

test("recovers completed structured legacy sets, retaining ordinal gaps", () => {
  const r = recoverExercise({
    ...base,
    note: "pause\n[legacy sets] set 1: 70 kg x 10 (done); set 2: 0 kg x 0 (skipped); set 3: 65 kg x 8 (done)",
  });
  assert.equal(r.status, "structured");
  assert.deepEqual(r.sets, [{ setIndex: 1, weight: 70, reps: 10 }, { setIndex: 3, weight: 65, reps: 8 }]);
});

test("imports explicit weights only with a matching summary and spells out inherited weight", () => {
  const reconstructed = recoverExercise({ ...base, note: "r 70x10 10 65.5x8 elbows in line" });
  assert.equal(reconstructed.status, "reconstructed");
  assert.equal(reconstructed.hasWarmup, true);
  assert.equal(reconstructed.sets[2].weight, 65.5);
  const proposed = recoverExercise({ ...base, note: "10 10 10" });
  assert.equal(proposed.status, "needs_review");
  assert.deepEqual(proposed.sets.map((set) => set.weight), [70, 70, 70]);
  assert.equal(recoverExercise({ ...base, note: "65x10 10" }).reason, "stored_summary_disagrees");
});

test("quarantines ambiguous shorthand and unknown weight while allowing bodyweight reps", () => {
  assert.equal(recoverExercise({ ...base, weight: 0, note: "10 10 10" }).reason, "unknown_weight");
  assert.equal(recoverExercise({ ...base, note: "70x5 5 5" }).reason, "ambiguous_old_shorthand");
  assert.equal(recoverExercise({ ...base, note: "10 10 25" }).reason, "ambiguous_old_shorthand");
  assert.equal(recoverExercise({ ...base, progressMetric: "reps", weight: 0, note: "10 8 8" }).status, "reconstructed");
  assert.equal(recoverExercise({ ...base, note: null }).status, "summary_only");
});

test("uses detailed sets for progress and excludes unresolved zero-weight summaries", () => {
  const sets = [{ setIndex: 1, weight: 70, reps: 8 }, { setIndex: 2, weight: 65, reps: 12 }];
  assert.equal(getPerformance(base, sets, "weight").weight, 70);
  assert.equal(getPerformance(base, sets, "reps").reps, 12);
  assert.equal(hasKnownWeight("weight", 0, false), false);
  assert.equal(hasKnownWeight("reps", 0, false), true);
  assert.equal(hasKnownWeight("weight", 0, true), true);
});
