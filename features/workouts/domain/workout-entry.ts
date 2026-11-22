import { SHORTHAND_WARMUP_TOKENS } from "../constants";

export type ParsedSet = {
  setIndex: number;
  weight: number;
  reps: number;
  completed: boolean;
};

export type ParsedChip =
  | { readonly type: "warmup"; readonly label: string }
  | {
      readonly type: "set";
      readonly setIndex: number;
      readonly weight: number;
      readonly reps: number;
      readonly label: string;
    }
  | { readonly type: "note"; readonly label: string };

export function setChips(sets: readonly Pick<ParsedSet, "setIndex" | "weight" | "reps">[], hasWarmup = false): ParsedChip[] {
  const chips = sets.map((set): ParsedChip => ({
    ...set,
    type: "set",
    label: set.weight > 0 ? `${set.weight}kg × ${set.reps}` : `${set.reps} reps`,
  }));
  if (hasWarmup) chips.unshift({ type: "warmup", label: "R" });
  return chips;
}

const SET_TOKEN = /^(\d+(?:[.,]\d+)?)[xXхХ*](\d+)(?:[xXхХ*](\d+))?$/;

export function parseWorkoutEntry(input: string, defaultWeight: number | null) {
  const separator = input.indexOf("|");
  const entry = separator < 0 ? input : input.slice(0, separator);
  const note = separator < 0 ? "" : input.slice(separator + 1).trim();
  const sets: ParsedSet[] = [];
  let weight = defaultWeight;
  let hasWarmup = false;

  const failure = (error: string) => ({ error, note, hasWarmup: false, sets: [], chips: [] });

  for (const token of entry.trim().split(/\s+/).filter(Boolean)) {
    if ((SHORTHAND_WARMUP_TOKENS as readonly string[]).includes(token.toLowerCase())) {
      hasWarmup = true;
      continue;
    }

    const explicit = token.match(SET_TOKEN);
    if (!explicit && !/^\d+$/.test(token)) {
      return failure("Use reps or weight x reps. Put comments after |.");
    }

    if (explicit) weight = Number(explicit[1].replace(",", "."));
    if (weight === null) return failure("Enter the weight before logging reps.");

    const reps = Number(explicit?.[3] ?? explicit?.[2] ?? token);
    const count = explicit?.[3] ? Number(explicit[2]) : 1;
    if (weight > 100_000 || reps < 1 || reps > 10_000 || count < 1 || count + sets.length > 100) {
      return failure("Enter a valid weight and a positive number of sets and reps.");
    }

    for (let index = 0; index < count; index++) {
      sets.push({ setIndex: sets.length + 1, weight, reps, completed: true });
    }
  }

  const chips = setChips(sets, hasWarmup);
  if (note) chips.push({ type: "note", label: note });
  return { error: null, note, hasWarmup, sets, chips };
}
