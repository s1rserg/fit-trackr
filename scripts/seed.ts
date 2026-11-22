import "dotenv/config";
import { postgres } from "../db";
import type { WorkoutType } from "../features/workouts/config";

type RawTemplateItem = {
  name: string;
  description: string;
  progressMetric: "weight" | "reps";
  sets: number;
  reps: string;
  orderIndex: number;
};

const TEMPLATES: Record<WorkoutType, RawTemplateItem[]> = {
  A: [
    {
      name: "Incline Chest Press",
      description: "Focus on upper chest. Control the negative.",
      progressMetric: "weight",
      sets: 3,
      reps: "6–10",
      orderIndex: 1,
    },
    {
      name: "Lat Pulldown",
      description: "Pull with elbows vertically down. Small body angle.",
      progressMetric: "weight",
      sets: 3,
      reps: "8–12",
      orderIndex: 2,
    },
    {
      name: "Leg Press",
      description: "Deep range of motion, maintain foot placement.",
      progressMetric: "weight",
      sets: 3,
      reps: "8–12",
      orderIndex: 3,
    },
    {
      name: "Machine Lateral Raise",
      description: "Lead with elbows. Slight forward angle.",
      progressMetric: "weight",
      sets: 3,
      reps: "12–20",
      orderIndex: 4,
    },
    {
      name: "Preacher Curl",
      description: "Strict isolation. Full stretch at bottom.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 5,
    },
    {
      name: "Overhead Triceps Extension",
      description: "Keep elbows tucked in. Stretch long head.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 6,
    },
    {
      name: "Captain's Chair Knee Raises",
      description: "Constant abs tension. Bring knees to chest.",
      progressMetric: "reps",
      sets: 3,
      reps: "10–20",
      orderIndex: 7,
    },
  ],
  B: [
    {
      name: "Pec Deck",
      description: "Arc movement. Handles at upper chest level. 2s squeeze.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 1,
    },
    {
      name: "Pull-Ups",
      description: "Full extension at bottom, chin over bar. Pull with back.",
      progressMetric: "reps",
      sets: 3,
      reps: "6–10",
      orderIndex: 2,
    },
    {
      name: "Lying Leg Curl",
      description: "Keeps quads fresh for Friday. Keep hips flush against pad.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 3,
    },
    {
      name: "Machine Shoulder Press",
      description: "Press straight up, control eccentric phase.",
      progressMetric: "weight",
      sets: 3,
      reps: "8–12",
      orderIndex: 4,
    },
    {
      name: "Hammer Curl",
      description: "Neutral grip. Squeeze brachialis at peak.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 5,
    },
    {
      name: "Overhead Triceps Extension",
      description: "Keep elbows tucked in. Stretch long head.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 6,
    },
    {
      name: "Leg Press Calf Raise",
      description: "Full extension and 1s pause at peak burn.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 7,
    },
  ],
  C: [
    {
      name: "Incline Chest Press",
      description: "Focus on upper chest. Control the negative.",
      progressMetric: "weight",
      sets: 3,
      reps: "6–10",
      orderIndex: 1,
    },
    {
      name: "Seated Row",
      description: "Scapula pull first, elbows back.",
      progressMetric: "weight",
      sets: 3,
      reps: "8–12",
      orderIndex: 2,
    },
    {
      name: "Leg Extensions",
      description: "Quads isolation. Controlled pause at peak extension.",
      progressMetric: "weight",
      sets: 3,
      reps: "8–12",
      orderIndex: 3,
    },
    {
      name: "Machine Lateral Raise",
      description: "Lead with elbows. Slight forward angle.",
      progressMetric: "weight",
      sets: 3,
      reps: "12–20",
      orderIndex: 4,
    },
    {
      name: "Reverse Pec Deck",
      description: "Focus on rear delts. Smooth movement without momentum.",
      progressMetric: "weight",
      sets: 3,
      reps: "12–20",
      orderIndex: 5,
    },
    {
      name: "Triceps Pressdown",
      description: "Superset with Bicep Cable Curl. Keep elbows pinned.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 6,
    },
    {
      name: "Bicep Cable Curl",
      description: "Superset with Triceps Pressdown. Strict isolation.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–15",
      orderIndex: 7,
    },
    {
      name: "Ab Crunch Machine",
      description: "Controlled abdominal crunch. Exhale on contraction.",
      progressMetric: "weight",
      sets: 3,
      reps: "10–20",
      orderIndex: 8,
    },
  ],
};

async function main() {
  const exerciseCatalog = new Map<string, { name: string; description: string; progressMetric: "weight" | "reps" }>();

  for (const type of ["A", "B", "C"] as const) {
    for (const item of TEMPLATES[type]) {
      if (!exerciseCatalog.has(item.name)) {
        exerciseCatalog.set(item.name, {
          name: item.name,
          description: item.description,
          progressMetric: item.progressMetric,
        });
      }
    }
  }

  if (!exerciseCatalog.has("Back Extension")) {
    exerciseCatalog.set("Back Extension", {
      name: "Back Extension",
      description: "Lower back and posterior chain focus.",
      progressMetric: "reps",
    });
  }
  if (!exerciseCatalog.has("Leg Extension")) {
    exerciseCatalog.set("Leg Extension", {
      name: "Leg Extension",
      description: "Quads isolation.",
      progressMetric: "weight",
    });
  }

  const items = (["A", "B", "C"] as const).flatMap((type) =>
    TEMPLATES[type].map((item) => ({
      workout_type: type,
      name: item.name,
      order_index: item.orderIndex,
      target_sets: item.sets,
      target_reps: item.reps,
    })),
  );
  const [, , templates] = await postgres.transaction((tx) => [
    tx("LOCK TABLE public.workout_template_items IN SHARE ROW EXCLUSIVE MODE"),
    tx(`
      INSERT INTO public.exercises (name, description, progress_metric)
      SELECT x.name, x.description, x."progressMetric"
      FROM jsonb_to_recordset($1::jsonb) AS x(name text, description text, "progressMetric" public.progress_metric)
      WHERE NOT EXISTS (SELECT FROM public.workout_template_items)
      ON CONFLICT (name) DO NOTHING
    `, [JSON.stringify([...exerciseCatalog.values()])]),
    tx(`
      INSERT INTO public.workout_template_items (workout_type, exercise_id, order_index, target_sets, target_reps)
      SELECT i.workout_type, e.id, i.order_index, i.target_sets, i.target_reps
      FROM jsonb_to_recordset($1::jsonb) AS i(
        workout_type public.workout_type, name text, order_index int, target_sets int, target_reps text
      )
      JOIN public.exercises e ON e.name = i.name
      WHERE NOT EXISTS (SELECT FROM public.workout_template_items)
      RETURNING id
    `, [JSON.stringify(items)]),
  ]);

  console.log(templates.length ? `Seeded ${templates.length} template items.` : "Existing templates retained.");

}

main().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});
