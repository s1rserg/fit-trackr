import { useState } from "react";
import { parseWorkoutEntry } from "@/features/workouts/domain/workout-entry";
import type { WorkoutSetLog } from "@/features/workouts/types";

export function QuickEntry({
  initial,
  weight,
  onApply,
  onCancel,
}: {
  initial: string;
  weight: number | null;
  onCancel: () => void;
  onApply: (sets: WorkoutSetLog[], note: string, warmup: boolean, raw: string) => void;
}) {
  const [text, setText] = useState(initial);
  const parsed = parseWorkoutEntry(text, weight);
  const error = parsed.error || (parsed.note.length > 240 ? "Keep notes under 241 characters." : "");
  return (
    <section className="athletic-card rounded-2xl p-4">
      <label htmlFor="quick" className="font-semibold">
        Quick entry
      </label>
      <p className="my-2 text-sm text-muted-foreground">
        Edit all sets for this exercise. Use R for warm-up and | before notes.
      </p>
      <textarea
        id="quick"
        className="ft-input"
        autoFocus
        value={text}
        maxLength={1000}
        placeholder="60x10 9 8 | Seat 3"
        onChange={(e) => setText(e.target.value)}
      />
      <p className="my-2 text-sm" role="status">
        {error || parsed.chips.map((c) => c.label).join(" · ") || "No sets entered"}
      </p>
      <div className="ft-row">
        <button className="ft-key" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="ft-link disabled:opacity-40"
          disabled={!!error || !parsed.sets.length}
          onClick={() => onApply(parsed.sets, parsed.note, parsed.hasWarmup, text)}
        >
          Apply {parsed.sets.length} sets
        </button>
      </div>
    </section>
  );
}
