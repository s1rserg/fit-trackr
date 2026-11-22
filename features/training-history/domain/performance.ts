import type { HistorySet, RecoveryStatus } from "./recovery";

export function getPerformance<T extends { weight: number; reps: number }>(
  summary: T,
  sets: readonly HistorySet[],
  metric: "weight" | "reps",
) {
  if (sets.length === 0) return summary;
  return sets.reduce((best, set) => {
    const better = metric === "reps"
      ? set.reps > best.reps || (set.reps === best.reps && set.weight > best.weight)
      : set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps);
    return better ? set : best;
  });
}

export function getRecoveryLabel(status: RecoveryStatus | null | undefined, hasSets: boolean) {
  switch (status) {
    case "structured": return "Recovered from original set details";
    case "reconstructed": return "Recovered from workout input";
    case "needs_review": return "Needs review";
    case "corrected": return "Manually confirmed";
    case "summary_only": return "Set details unavailable";
    default: return hasSets ? null : "Set details unavailable";
  }
}

export function hasKnownWeight(
  metric: "weight" | "reps",
  weight: number,
  hasSets: boolean,
) {
  return hasSets || metric === "reps" || weight > 0;
}

export function getRecoveryReason(reason: string) {
  switch (reason) {
    case "weight_inferred_from_summary": return "Proposed sets use the weight from the saved summary.";
    case "stored_summary_disagrees": return "The workout input and the saved summary disagree.";
    case "older_export_disagrees": return "The earlier export and this record disagree.";
    case "unknown_weight": return "The weight is missing from the saved record.";
    default: return "Check the original note and enter the completed sets.";
  }
}
