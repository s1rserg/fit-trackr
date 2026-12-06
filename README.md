# Fit Trackr

Mobile-first workout tracker built with Next.js App Router, Neon PostgreSQL, Drizzle, React Hook Form, and Zod.

## Local setup

Install Node.js, the PostgreSQL client (`psql`), and the project dependencies with `npm ci`. Set `DATABASE_URL` and `APP_PIN` in `.env.local` for the app. Export `DATABASE_URL` explicitly before running database commands so the target branch is deliberate.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Seed only a fresh development database. The seed script writes the starter exercise catalog and workout templates. The application stores completed sessions in `workouts`, exercises in `performed_exercises`, and individual sets in `workout_sets`.

## Database migrations and recovery

Versioned migrations live in `db/migrations`. The runner holds a PostgreSQL advisory lock and records each applied revision and checksum in `fit_trackr_migrations`. A failure rolls back the pending batch. Use a direct connection from the intended Neon branch.

```sh
npm run db:recover-history -- --backup backups/workout-export.json
npm run db:recover-history -- --database
npm run db:recover-history -- --apply
```

The first command reads a local export. The second reads the configured DB and previews unprocessed history. The third applies that classification to the configured database. Redirect reports to a private file if needed. The importer preserves original summaries and notes, leaves manual corrections intact, and skips rows that changed after classification. Run a preview again after applying and review any new or skipped rows. Review proposed sets from **History → Edit sets**.

For rollout, take a fresh production backup, run both migrations and historical recovery on a clone first, and verify history, progress and recording there. Apply additive migrations before deploying the new code. Run the importer again after the cutover for any entries created by the previous release. Preserve the old production app release for a code rollback and retain the new tables so that post-cutover sets remain available.

## Checks

```sh
npm test
npm run build
```

## Android rest timer

The Android app opens the HTTPS fit-trackr deployment in Capacitor. Deploy the
matching web changes first. Build with JDK 21 and the Android SDK for API 35.
Set `FIT_TRACKR_ANDROID_URL` before syncing to use a different deployment.

```sh
npm ci
npx cap sync android
cd android
./gradlew assembleDebug
```

Install `android/app/build/outputs/apk/debug/app-debug.apk`, open a workout,
tap **Timer**, and allow notifications. Expand the notification to access
**1 min**, **2 min**, **2:30**, and **3 min**. The running timer shows
**−10 sec**, **Stop**, and **+30 sec**. Lock-screen visibility follows Android
notification settings. On Android 12 and later, allowing **Alarms & reminders**
for Fit Trackr makes the rest-finished alert more precise while the device sleeps.
