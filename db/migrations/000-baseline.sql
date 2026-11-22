BEGIN;

DO $$
BEGIN
  CREATE TYPE public.workout_type AS ENUM ('A', 'B', 'C');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.progress_metric AS ENUM ('weight', 'reps');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.workouts (
  id serial PRIMARY KEY,
  type public.workout_type NOT NULL,
  date_completed timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exercises (
  id serial PRIMARY KEY,
  name text NOT NULL,
  description text,
  progress_metric public.progress_metric NOT NULL DEFAULT 'weight'
);

CREATE UNIQUE INDEX IF NOT EXISTS exercises_name_unique ON public.exercises (name);

CREATE TABLE IF NOT EXISTS public.workout_template_items (
  id serial PRIMARY KEY,
  workout_type public.workout_type NOT NULL,
  exercise_id integer NOT NULL REFERENCES public.exercises (id) ON DELETE CASCADE,
  order_index integer NOT NULL,
  target_sets integer NOT NULL DEFAULT 3,
  target_reps text NOT NULL DEFAULT '10-12'
);

CREATE TABLE IF NOT EXISTS public.performed_exercises (
  id serial PRIMARY KEY,
  workout_id integer NOT NULL REFERENCES public.workouts (id) ON DELETE CASCADE,
  exercise_id integer NOT NULL REFERENCES public.exercises (id) ON DELETE RESTRICT,
  note text,
  weight real NOT NULL DEFAULT 0,
  reps integer NOT NULL DEFAULT 0,
  order_index integer NOT NULL
);

COMMIT;
