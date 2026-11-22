// Shared by the application, the importer, and the PostgreSQL acceptance test.
export const readUnprocessedHistory = `
  SELECT p.id, p.exercise_id AS "exerciseId", e.name, w.type AS "workoutType",
         w.date_completed::text AS "dateCompleted", p.order_index AS "orderIndex",
         e.progress_metric AS "progressMetric", p.note, p.weight, p.reps
  FROM public.performed_exercises p
  JOIN public.workouts w ON w.id = p.workout_id
  JOIN public.exercises e ON e.id = p.exercise_id
  WHERE w.client_session_id IS NULL AND p.raw_input IS NULL AND p.history_revision = 0
    AND NOT EXISTS (SELECT FROM public.workout_sets s WHERE s.performed_exercise_id = p.id)
    AND NOT EXISTS (SELECT FROM public.history_recovery r WHERE r.performed_exercise_id = p.id)
  ORDER BY p.id
`;

export const importRecovery = `
  WITH candidates AS (
    SELECT i.* FROM jsonb_to_recordset($1::jsonb) AS i(
      id int, exercise_id int, workout_type text, date_completed timestamptz,
      order_index int, weight real, reps int, note text, status text, reason text,
      sets jsonb, has_warmup boolean
    )
    JOIN public.performed_exercises p ON p.id = i.id
    JOIN public.workouts w ON w.id = p.workout_id
    WHERE w.client_session_id IS NULL AND p.raw_input IS NULL AND p.history_revision = 0
      AND i.exercise_id = p.exercise_id AND i.workout_type = w.type::text
      AND i.date_completed = w.date_completed AND i.order_index = p.order_index
      AND i.weight = p.weight AND i.reps = p.reps AND i.note IS NOT DISTINCT FROM p.note
      AND NOT EXISTS (SELECT FROM public.workout_sets s WHERE s.performed_exercise_id = p.id)
    ORDER BY p.id
    FOR UPDATE OF p
  ), saved AS (
    INSERT INTO public.history_recovery (performed_exercise_id, status, reason, proposed_sets, has_warmup)
    SELECT id, status, reason, CASE WHEN status = 'needs_review' THEN sets ELSE '[]'::jsonb END, has_warmup
    FROM candidates
    ON CONFLICT (performed_exercise_id) DO NOTHING
    RETURNING performed_exercise_id, status
  ), restored_sets AS (
    INSERT INTO public.workout_sets (performed_exercise_id, set_index, weight, reps)
    SELECT r.performed_exercise_id, s."setIndex", s.weight, s.reps
    FROM saved r JOIN candidates c ON c.id = r.performed_exercise_id
    CROSS JOIN LATERAL jsonb_to_recordset(c.sets) AS s("setIndex" int, weight numeric, reps int)
    WHERE r.status IN ('structured', 'reconstructed')
  ), bumped AS (
    UPDATE public.performed_exercises p SET history_revision = p.history_revision + 1
    FROM saved r WHERE p.id = r.performed_exercise_id
  )
  SELECT status, count(*)::int AS count FROM saved GROUP BY status
`;

export const correctExercise = `
  WITH original AS (
    SELECT p.*, COALESCE(r.has_warmup, p.has_warmup) AS effective_warmup,
      r.status AS recovery_status,
      COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.set_index)
                FROM public.workout_sets s WHERE s.performed_exercise_id = p.id), '[]'::jsonb) AS sets
    FROM public.performed_exercises p
    LEFT JOIN public.history_recovery r ON r.performed_exercise_id = p.id
    WHERE p.id = $1 AND p.history_revision = $2
    FOR UPDATE OF p
  ), submitted_sets AS (
    SELECT * FROM jsonb_to_recordset($4::jsonb) AS s("setIndex" int, weight numeric, reps int)
  ), top_set AS (
    SELECT s.weight, s.reps
    FROM submitted_sets s
    ORDER BY s.weight DESC, s."setIndex"
    LIMIT 1
  ), changed AS (
    UPDATE public.performed_exercises p
    SET exercise_id = $3, weight = t.weight, reps = t.reps, has_warmup = $5,
        history_revision = p.history_revision + 1
    FROM original o CROSS JOIN top_set t WHERE p.id = o.id
    RETURNING p.id, p.workout_id
  ), removed AS (
    DELETE FROM public.workout_sets w USING changed c
    WHERE w.performed_exercise_id = c.id
      AND NOT EXISTS (SELECT FROM submitted_sets s WHERE s."setIndex" = w.set_index)
  ), new_sets AS (
    INSERT INTO public.workout_sets (performed_exercise_id, set_index, weight, reps)
    SELECT c.id, s."setIndex", s.weight, s.reps FROM changed c CROSS JOIN submitted_sets s
    ON CONFLICT (performed_exercise_id, set_index)
    DO UPDATE SET weight = excluded.weight, reps = excluded.reps
  ), recovery AS (
    INSERT INTO public.history_recovery (performed_exercise_id, status, reason, has_warmup)
    SELECT id, 'corrected', 'manual_confirmation', $5 FROM changed
    ON CONFLICT (performed_exercise_id) DO UPDATE
    SET status = excluded.status, reason = excluded.reason, proposed_sets = '[]', has_warmup = excluded.has_warmup
  ), audit AS (
    INSERT INTO public.history_corrections (workout_id, performed_exercise_id, before_value, after_value)
    SELECT c.workout_id, c.id, jsonb_build_object(
      'exerciseId', o.exercise_id, 'weight', o.weight, 'reps', o.reps,
      'hasWarmup', o.effective_warmup, 'sets', o.sets, 'source', o.recovery_status
    ), jsonb_build_object('exerciseId', $3::int, 'sets', $4::jsonb, 'hasWarmup', $5::boolean)
    FROM changed c JOIN original o ON o.id = c.id
  )
  SELECT id FROM changed
`;

export const correctWorkoutDate = `
  WITH original AS (
    SELECT id, date_completed FROM public.workouts
    WHERE id = $1 AND history_revision = $2
    FOR UPDATE
  ), changed AS (
    UPDATE public.workouts w
    SET date_completed = $3::timestamptz, history_revision = w.history_revision + 1
    FROM original o WHERE w.id = o.id
    RETURNING w.id, w.date_completed
  ), audit AS (
    INSERT INTO public.history_corrections (workout_id, before_value, after_value)
    SELECT c.id, jsonb_build_object('dateCompleted', o.date_completed),
      jsonb_build_object('dateCompleted', c.date_completed)
    FROM changed c JOIN original o ON o.id = c.id
  )
  SELECT id FROM changed
`;
