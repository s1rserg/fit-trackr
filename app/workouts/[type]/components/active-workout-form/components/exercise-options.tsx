import { useRef } from "react";
import { Check, Flame, SlidersHorizontal, Timer, X } from "lucide-react";
import type { ActiveWorkoutExercise } from "@/features/workouts/types";
import { EditableDescription } from "./editable-description";

export const REST_OPTIONS = [0, 60, 90, 120, 150, 180];
export const STEP_OPTIONS = [0.5, 1, 1.25, 2, 2.5, 5, 10];

function duration(seconds: number) {
  return seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "Off";
}

type Props = {
  card: ActiveWorkoutExercise;
  rest: number;
  step: number;
  warm: boolean;
  onChange: (seconds: number, increment: number) => void;
  onToggle: () => void;
};

export function ExerciseOptions({ card, rest, step, warm, onChange, onToggle }: Props) {
  const sheet = useRef<HTMLDialogElement>(null);
  const weighted = card.progressMetric === "weight";
  const option =
    "min-h-11 rounded-xl text-sm font-semibold bg-white/[.06] text-zinc-200 aria-pressed:bg-primary aria-pressed:text-black";
  return (
    <div className="mt-2 mb-4 flex gap-2 text-sm">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Exercise settings, rest ${duration(rest)}, technique`}
        className="ft-row flex-1 rounded-xl bg-[#1b1f24] px-3 py-3 font-medium text-zinc-100"
        onClick={() => sheet.current?.showModal()}
      >
        <span className="flex items-center gap-1.5">
          <Timer size={16} className="text-muted-foreground" /> {duration(rest)}
        </span>
        {weighted && <span className="border-l border-white/15 pl-2 text-zinc-300">{step} kg</span>}
        <SlidersHorizontal size={16} className="text-muted-foreground" />
      </button>
      <button
        type="button"
        aria-pressed={warm}
        onClick={onToggle}
        className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-[#1b1f24] px-3 font-medium text-zinc-200 aria-pressed:bg-primary/15 aria-pressed:text-primary"
      >
        {warm ? <Check size={16} /> : <Flame size={16} />} Warm-up
      </button>
      <dialog
        ref={sheet}
        aria-labelledby="settings-title"
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current.close();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[90dvh] w-full max-w-xl rounded-t-3xl border border-white/10 bg-[#14171b] text-white backdrop:bg-black/70"
      >
        <div className="space-y-5 p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          <header className="ft-row">
            <div>
              <p className="ft-label text-primary">Exercise settings</p>
              <h2 id="settings-title" className="mt-1 text-2xl">
                {card.name}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close settings"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/5"
              onClick={() => sheet.current?.close()}
            >
              <X size={20} />
            </button>
          </header>
          <fieldset>
            <legend className="mb-2 font-semibold">Rest after each set</legend>
            <div className="grid grid-cols-3 gap-2">
              {REST_OPTIONS.map((t) => (
                <button
                  type="button"
                  key={t}
                  className={option}
                  aria-pressed={rest === t}
                  onClick={() => onChange(t, step)}
                >
                  {duration(t)}
                </button>
              ))}
            </div>
          </fieldset>
          {weighted && (
            <fieldset>
              <legend className="mb-2 font-semibold">
                Weight increment <span className="text-muted-foreground">(kg)</span>
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {STEP_OPTIONS.map((w) => (
                  <button
                    type="button"
                    key={w}
                    className={option}
                    aria-pressed={step === w}
                    onClick={() => onChange(rest, w)}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <section className="border-t border-white/10 pt-4">
            <h3 className="font-semibold">Technique</h3>
            <EditableDescription exerciseId={card.exerciseId} initialDescription={card.description} />
          </section>
          <button type="button" className="ft-action" onClick={() => sheet.current?.close()}>
            Done
          </button>
        </div>
      </dialog>
    </div>
  );
}
