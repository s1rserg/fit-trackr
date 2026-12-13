import test from "node:test";
import assert from "node:assert/strict";
import { loggedSets, sessionSets, suggestedSet } from "./set-logger";
import type { ActiveWorkoutExercise } from "../types";

const exercise: ActiveWorkoutExercise = {
  name: "Press",
  exerciseId: 1,
  description: "",
  note: "",
  progressMetric: "weight",
  targetSets: 3,
  targetReps: "6–10",
  orderIndex: 1,
  previousWorkoutDate: null,
  previousHasWarmup: false,
  previousSets: sessionSets(2, [
    { weight: 50, reps: 10 },
    { weight: 60, reps: 8 },
  ]),
  setLogs: sessionSets(3, []),
};
test("suggestions never complete untouched sets", () => {
  const next = suggestedSet(exercise, []);
  assert.deepEqual(next, { weight: 50, reps: 10 });
  const sets = sessionSets(3, [next]);
  assert.equal(loggedSets(sets).length, 1);
  assert.equal(sets[1].reps, 0);
  assert.deepEqual(suggestedSet(exercise, loggedSets(sets)), { weight: 60, reps: 8 });
});
test("carry today's override forward and keep reps-only sets unweighted", () => {
  const logged = sessionSets(1, [{ weight: 55, reps: 9 }]);
  assert.equal(suggestedSet(exercise, logged).weight, 55);
  assert.equal(suggestedSet({ ...exercise, progressMetric: "reps" }, logged).weight, 0);
  assert.equal(loggedSets(sessionSets(3, [])).length, 0);
});
