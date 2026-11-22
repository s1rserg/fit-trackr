import "server-only";

import { cookies } from "next/headers";

import { AUTH_COOKIE_NAME } from "./config";
import { getExpectedAuthToken } from "./utils";

export async function hasWorkoutAccess() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    return token === await getExpectedAuthToken();
  } catch {
    return false;
  }
}
