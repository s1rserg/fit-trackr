import { Minus, Plus } from "lucide-react";

type Props = { label: string; value: string; step: number; onChange: (value: string) => void };
export function SetControl({ label, value, step, onChange }: Props) {
  const reps = label === "Reps";
  const adjust = (direction: number) =>
    onChange(
      String(
        Math.max(
          reps ? 1 : 0,
          Math.round(((Number(value.replace(",", ".")) || 0) + step * direction) * 1000) / 1000,
        ),
      ),
    );
  return (
    <div className="ft-row mt-4">
      <label className="w-10 shrink-0 text-muted-foreground" htmlFor={label}>
        {label}
      </label>
      <button
        className="ft-key grid size-12 shrink-0 place-items-center rounded-full"
        aria-label={`Decrease ${label}`}
        onClick={() => adjust(-1)}
      >
        <Minus size={20} />
      </button>
      <input
        id={label}
        className="ft-title min-w-0 w-full bg-transparent text-center text-4xl tabular-nums"
        inputMode={reps ? "numeric" : "decimal"}
        value={value}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        className="ft-key grid size-12 shrink-0 place-items-center rounded-full"
        aria-label={`Increase ${label}`}
        onClick={() => adjust(1)}
      >
        <Plus size={20} />
      </button>
    </div>
  );
}
