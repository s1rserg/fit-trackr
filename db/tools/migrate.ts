import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL to the intended PostgreSQL branch.");

const root = join(process.cwd(), "db/migrations");
const files = readdirSync(root).filter((file) => /^\d{3}-[a-z0-9-]+\.sql$/.test(file)).sort();
const versions = new Set(files.map((file) => file.slice(0, 3)));
if (versions.size !== files.length || files.length === 0) throw new Error("Migration versions must be unique.");

const migrations = files.map((file) => {
  const content = readFileSync(join(root, file), "utf8");
  const checksum = createHash("sha256").update(content).digest("hex");
  const body = content.trim().replace(/^BEGIN;\s*/, "").replace(/\s*COMMIT;$/, "");
  return `
DO $journal$
BEGIN
  IF EXISTS (SELECT FROM public.fit_trackr_migrations WHERE name = '${file}' AND checksum <> '${checksum}') THEN
    RAISE EXCEPTION 'Migration checksum mismatch for ${file}';
  END IF;
END $journal$;
SELECT NOT EXISTS (SELECT FROM public.fit_trackr_migrations WHERE name = '${file}') AS pending \\gset
\\if :pending
${body}
INSERT INTO public.fit_trackr_migrations (name, checksum) VALUES ('${file}', '${checksum}');
\\endif
`;
});

const input = `
BEGIN;
SELECT pg_advisory_xact_lock(913477315);
CREATE TABLE IF NOT EXISTS public.fit_trackr_migrations (
  name text PRIMARY KEY,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);
${migrations.join("\n")}
COMMIT;
`;
const result = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1"], {
  env: { ...process.env, PGDATABASE: url },
  input,
  stdio: ["pipe", "inherit", "inherit"],
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
