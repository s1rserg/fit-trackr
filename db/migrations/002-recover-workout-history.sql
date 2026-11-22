BEGIN;

ALTER TABLE public.workouts ADD COLUMN history_revision integer NOT NULL DEFAULT 0;
ALTER TABLE public.performed_exercises ADD COLUMN history_revision integer NOT NULL DEFAULT 0;

CREATE TABLE public.history_recovery (
  performed_exercise_id integer PRIMARY KEY REFERENCES public.performed_exercises(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('structured', 'reconstructed', 'needs_review', 'summary_only', 'corrected')),
  reason text NOT NULL,
  proposed_sets jsonb NOT NULL DEFAULT '[]',
  has_warmup boolean NOT NULL DEFAULT false
);

CREATE TABLE public.history_corrections (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workout_id integer NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  performed_exercise_id integer REFERENCES public.performed_exercises(id) ON DELETE CASCADE,
  corrected_at timestamptz NOT NULL DEFAULT now(),
  before_value jsonb NOT NULL,
  after_value jsonb NOT NULL
);

CREATE INDEX workouts_history_order_idx ON public.workouts (date_completed DESC, id DESC);
CREATE INDEX performed_exercises_exercise_history_idx ON public.performed_exercises (exercise_id, workout_id);
CREATE INDEX performed_exercises_workout_order_idx ON public.performed_exercises (workout_id, order_index, id);

COMMIT;
