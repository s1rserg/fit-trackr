import assert from "node:assert/strict";
import test from "node:test";

import type { ActiveWorkoutSubmission } from "../schemas";
import { prepareCompletedWorkout } from "./completed-workout";
import { parseWorkoutEntry } from "./workout-entry";

const weightsAndReps = (input: string, weight: number | null) =>
  parseWorkoutEntry(input, weight).sets.map((set) => [set.weight, set.reps]);

test("uses the prefilled weight for reps-only shorthand", () => {
  assert.deepEqual(weightsAndReps("10 10 10", 70), [[70, 10], [70, 10], [70, 10]]);
  assert.deepEqual(weightsAndReps("25 25 25", 70), [[70, 25], [70, 25], [70, 25]]);
  assert.deepEqual(weightsAndReps("10 10", 0), [[0, 10], [0, 10]]);
  assert.match(parseWorkoutEntry("10 10 10", null).error ?? "", /weight/);
});

test("preserves low rep sets, mixed weights, and explicit repeats", () => {
  assert.deepEqual(weightsAndReps("70x5 5 5", null), [[70, 5], [70, 5], [70, 5]]);
  assert.deepEqual(weightsAndReps("60x12 65,5х2x8", null), [[60, 12], [65.5, 8], [65.5, 8]]);
  assert.deepEqual(weightsAndReps("60x2x5 65.5х8 7", null), [[60, 5], [60, 5], [65.5, 8], [65.5, 7]]);
  assert.ok(parseWorkoutEntry("70x10000000x5", null).error);
  assert.ok(parseWorkoutEntry("70x5x", null).error);
});

test("keeps warm-up and comments separate from completed sets", () => {
  const entry = parseWorkoutEntry("r 70x12 10 | pause on last rep", null);
  assert.equal(entry.note, "pause on last rep");
  assert.equal(entry.hasWarmup, true);
  assert.deepEqual(entry.chips.map((chip) => chip.type), ["warmup", "set", "set", "note"]);
});

test("persists all completed sets, ignoring placeholders and rejecting invalid positions", () => {
  const exercise: ActiveWorkoutSubmission["exercises"][number] = {
    exerciseId: 1, orderIndex: 1, name: "Leg press", description: "",
    progressMetric: "weight", targetSets: 3, targetReps: "10-12",
    rawInput: "70x12 67.5x8 | pause", note: "pause",
    setLogs: [
      { setIndex: 2, weight: 67.5, reps: 8, completed: true },
      { setIndex: 1, weight: 70, reps: 12, completed: true },
      { setIndex: 3, weight: 70, reps: 0, completed: false },
    ],
  };
  const result = prepareCompletedWorkout({ type: "A", exercises: [exercise] });
  assert.ok(result.ok);
  assert.deepEqual(result.workout.exercises[0].sets, [
    { set_index: 1, weight: 70, reps: 12 },
    { set_index: 2, weight: 67.5, reps: 8 },
  ]);
  assert.equal(prepareCompletedWorkout({ type: "A", exercises: [exercise, exercise] }).ok, false);
  assert.equal(prepareCompletedWorkout({
    type: "A",
    exercises: [{ ...exercise, setLogs: [{ setIndex: 1, weight: 70, reps: 0, completed: true }] }],
  }).ok, false);
});

test("loads drafts from before the rewrite without recalculating recorded sets", async () => {
  const { decodeWorkoutDraft, WORKOUT_DRAFT_VERSION } = await import("./workout-draft");
  const draft: ActiveWorkoutSubmission = {
    type: "A",
    clientSessionId: "b3dbdbfe-2af5-49da-97e2-7cc6a035bc15",
    exercises: [{
      exerciseId: 1, name: "Leg press", description: "", orderIndex: 1,
      progressMetric: "weight", targetSets: 3, targetReps: "10-12", note: "10 10 10",
      setLogs: [{ setIndex: 1, weight: 70, reps: 10, completed: true }],
    }],
  };
  const restored = decodeWorkoutDraft(JSON.stringify(draft), "A");
  assert.equal(restored?.exercises[0].rawInput, "10 10 10");
  assert.deepEqual(restored?.exercises[0].setLogs, draft.exercises[0].setLogs);
  assert.equal(restored?.clientSessionId, draft.clientSessionId);
  assert.equal(decodeWorkoutDraft(JSON.stringify({ ...draft, draftVersion: WORKOUT_DRAFT_VERSION + 1 }), "A"), null);
  assert.equal(decodeWorkoutDraft(JSON.stringify(draft), "B"), null);
});

test("resumed drafts keep their exercise IDs and order across template edits", async () => {
  const { getDraftExerciseCards } = await import("./workout-draft");
  const current = {
    exerciseId: 1, orderIndex: 1, name: "Current name", description: "", note: "last session",
    progressMetric: "weight" as const, targetSets: 3, targetReps: "10-12",
    previousWorkoutDate: null, previousSets: [], previousHasWarmup: false,
    setLogs: [{ setIndex: 1, weight: 55, reps: 10, completed: false }],
  };
  const oldSet = { setIndex: 1, weight: 70, reps: 10, completed: true };
  const oldOne = { ...current, name: "Saved name", orderIndex: 2, setLogs: [oldSet] };
  const retired = { ...oldOne, exerciseId: 2, orderIndex: 1, name: "Retired exercise" };
  const draft = { type: "A" as const, exercises: [retired, oldOne] };
  const cards = getDraftExerciseCards(draft, [current]);
  assert.deepEqual(cards.map((card) => [card.exerciseId, card.orderIndex]), [[2, 1], [1, 2]]);
  assert.equal(cards[0].setLogs[0].weight, 70);
  assert.equal(cards[1].note, "last session");
  assert.equal(draft.exercises[1].setLogs[0].weight, 70);
});
