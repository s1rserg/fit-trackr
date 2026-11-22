import { saveWorkoutSession } from "@/features/workouts/server/save-workout-session";

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return Response.json({ success: false, error: "Expected a JSON workout." }, { status: 415 });
  }
  const size = request.headers.get("content-length");
  if (size && Number(size) > 2_000_000) {
    return Response.json({ success: false, error: "Workout payload is too large." }, { status: 413 });
  }

  const input = await request.json().catch(() => null);
  return Response.json(await saveWorkoutSession(input));
}
