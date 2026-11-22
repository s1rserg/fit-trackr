import { integer, pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { workoutTypeEnum } from "./enums";

export const workouts = pgTable("workouts", {
  historyRevision: integer("history_revision").notNull().default(0),
  id: serial("id").primaryKey(),
  clientSessionId: uuid("client_session_id").unique("workouts_client_session_id_key"),
  submissionHash: text("submission_hash"),
  type: workoutTypeEnum("type").notNull(),
  dateCompleted: timestamp("date_completed", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
