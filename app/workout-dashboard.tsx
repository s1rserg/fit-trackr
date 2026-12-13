"use client";

import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { readActiveWorkoutDraft } from "./workouts/[type]/components/active-workout-form/storage";
import { ChartNoAxesCombined, ChevronRight, History } from "lucide-react";
import {
  readCompletedWorkout,
  rememberCompletedWorkout,
  type CompletedWorkoutSummary,
} from "@/features/workouts/completed-workout-storage";
import { ROUTES, WORKOUT_METADATA, WORKOUT_TYPES, type WorkoutType } from "@/features/workouts/constants";

import { formatShortDateTime } from "./utils/format-date";

function getNextWorkoutType(lastWorkoutType?: WorkoutType): WorkoutType {
  if (lastWorkoutType === WORKOUT_TYPES.A) return WORKOUT_TYPES.B;
  if (lastWorkoutType === WORKOUT_TYPES.B) return WORKOUT_TYPES.C;
  return WORKOUT_TYPES.A;
}

export function WorkoutDashboard({
  serverWorkout,
  serverWorkoutDateLabel,
  totalSessionsCount,
}: {
  serverWorkout: CompletedWorkoutSummary | null;
  serverWorkoutDateLabel: string | null;
  totalSessionsCount: number;
}) {
  const [drafts, setDrafts] = useState<WorkoutType[]>([]);
  const [offline, setOffline] = useState(false);
  const [cachedWorkout, setCachedWorkout] = useState<CompletedWorkoutSummary | null>(null);

  useEffect(() => {
    const update = () => {
      setDrafts(Object.values(WORKOUT_TYPES).filter((type) => readActiveWorkoutDraft(type)));
      setOffline(!navigator.onLine);
      setCachedWorkout(readCompletedWorkout());
    };
    if (serverWorkout) rememberCompletedWorkout(serverWorkout);
    update();
    window.addEventListener("pageshow", update);
    window.addEventListener("storage", update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("pageshow", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [serverWorkout]);

  const newerCachedWorkout =
    offline &&
    cachedWorkout &&
    (!serverWorkout || Date.parse(cachedWorkout.dateCompleted) > Date.parse(serverWorkout.dateCompleted))
      ? cachedWorkout
      : null;
  const lastWorkout = newerCachedWorkout ?? serverWorkout;
  const nextWorkoutType = getNextWorkoutType(lastWorkout?.type);
  const lastWorkoutDateLabel = newerCachedWorkout
    ? formatShortDateTime(newerCachedWorkout.dateCompleted)
    : serverWorkoutDateLabel;

  const focus = drafts[0] ?? nextWorkoutType;
  return (
    <main className="space-y-6">
      <header className="ft-row">
        <Brand />
        <span className="text-sm text-muted-foreground">
          {offline ? "Offline" : `${totalSessionsCount} sessions`}
        </span>
      </header>
      <section className="athletic-card rounded-3xl p-5">
        <p className="ft-label text-primary">{drafts.length ? "In progress" : "Up next"}</p>
        <h1 className="mt-3 text-4xl">{WORKOUT_METADATA[focus].title}</h1>
        <p className="mb-6 mt-1 text-muted-foreground">{WORKOUT_METADATA[focus].subtitle}</p>
        <a href={ROUTES.WORKOUT(focus)} className="ft-action">
          {drafts.length ? "Resume" : "Start"} workout <ChevronRight size={20} />
        </a>
      </section>
      {lastWorkout && (
        <p className="text-sm text-muted-foreground">
          Last completed · Full Body {lastWorkout.type} · {lastWorkoutDateLabel}
        </p>
      )}
      <section>
        <h2 className="ft-label mb-2">Other routines</h2>
        {Object.values(WORKOUT_TYPES)
          .filter((t) => t !== focus)
          .map((t) => (
            <a key={t} className="ft-row border-b py-4" href={ROUTES.WORKOUT(t)}>
              <span>
                <span className="ft-title text-lg">{WORKOUT_METADATA[t].title}</span>
                <span className="block text-sm text-muted-foreground">{WORKOUT_METADATA[t].subtitle}</span>
              </span>
              <span className="ft-row text-primary">
                {drafts.includes(t) ? "Resume" : t === nextWorkoutType ? "Up next" : ""}
                <ChevronRight size={18} />
              </span>
            </a>
          ))}
      </section>
      <nav className="grid grid-cols-2 gap-3">
        <a className="ft-key flex items-center justify-center gap-2" href={ROUTES.HISTORY}>
          <History size={17} />
          History
        </a>
        <a className="ft-key flex items-center justify-center gap-2" href={ROUTES.PROGRESS}>
          <ChartNoAxesCombined size={17} />
          Progress
        </a>
      </nav>
    </main>
  );
}
