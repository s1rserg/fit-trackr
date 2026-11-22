BEGIN;

ALTER TABLE public.workouts
  ADD COLUMN client_session_id uuid UNIQUE,
  ADD COLUMN submission_hash text;

ALTER TABLE public.performed_exercises
  ADD COLUMN raw_input text,
  ADD COLUMN has_warmup boolean NOT NULL DEFAULT false;

CREATE TABLE public.workout_sets (
  performed_exercise_id integer NOT NULL REFERENCES public.performed_exercises(id) ON DELETE CASCADE,
  set_index integer NOT NULL CHECK (set_index > 0),
  weight numeric NOT NULL CHECK (weight >= 0 AND weight < 'Infinity'::numeric),
  reps integer NOT NULL CHECK (reps > 0),
  PRIMARY KEY (performed_exercise_id, set_index)
);

COMMIT;
