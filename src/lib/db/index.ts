import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(process.cwd(), "apollo-cohort.db");

// Create database connection
export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL"); // Better concurrency

// Initialize database (run migrations)
export function initializeDatabase() {
  const schemaPath = path.join(process.cwd(), "src/lib/db/schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf-8");
  db.exec(schema);
  console.log("✅ Database initialized at", DB_PATH);
}

// Job Titles
export interface JobTitle {
  id: number;
  title: string;
  is_default: boolean;
  persona: string;
  created_at: string;
}

export function getJobTitles(): JobTitle[] {
  return db
    .prepare("SELECT * FROM preset_job_titles ORDER BY persona, title")
    .all() as JobTitle[];
}

export function getJobTitlesByPersona(): Record<string, JobTitle[]> {
  const titles = getJobTitles();
  return titles.reduce((acc, title) => {
    if (!acc[title.persona]) {
      acc[title.persona] = [];
    }
    acc[title.persona].push(title);
    return acc;
  }, {} as Record<string, JobTitle[]>);
}

export function createJobTitle(
  title: string,
  persona: string,
  is_default: boolean = false
): number {
  const stmt = db.prepare(`
    INSERT INTO preset_job_titles (title, persona, is_default)
    VALUES (?, ?, ?)
  `);
  const result = stmt.run(title, persona, is_default);
  return result.lastInsertRowid as number;
}

export function updateJobTitle(
  id: number,
  title: string,
  persona: string
): void {
  const stmt = db.prepare(`
    UPDATE preset_job_titles
    SET title = ?, persona = ?
    WHERE id = ? AND is_default = 0
  `);
  stmt.run(title, persona, id);
}

export function deleteJobTitle(id: number): void {
  const stmt = db.prepare(`
    DELETE FROM preset_job_titles
    WHERE id = ? AND is_default = 0
  `);
  stmt.run(id);
}

export function getJobTitlesByIds(ids: number[]): JobTitle[] {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(", ");
  return db
    .prepare(`SELECT * FROM preset_job_titles WHERE id IN (${placeholders})`)
    .all(...ids) as JobTitle[];
}

export function validateJobTitleIds(ids: number[]): { valid: boolean; invalidIds: number[] } {
  const existingTitles = getJobTitlesByIds(ids);
  const existingIds = new Set(existingTitles.map((t) => t.id));
  const invalidIds = ids.filter((id) => !existingIds.has(id));
  return { valid: invalidIds.length === 0, invalidIds };
}

// Cohort Runs
export interface CohortRun {
  id: number;
  cohort_name: string;
  list_id: string | null;
  total_contacts: number;
  status: "pending" | "processing" | "completed" | "failed";
  job_titles: string;
  run_at: string;
  completed_at: string | null;
  error_message: string | null;
}

export function createCohortRun(data: {
  cohort_name: string;
  job_titles: string;
  status: string;
}): number {
  const stmt = db.prepare(`
    INSERT INTO cohort_runs (cohort_name, job_titles, status)
    VALUES (?, ?, ?)
  `);
  const result = stmt.run(data.cohort_name, data.job_titles, data.status);
  return result.lastInsertRowid as number;
}

// Whitelist of allowed fields for cohort run updates (prevents SQL injection)
const COHORT_RUN_UPDATE_FIELDS = ['list_id', 'total_contacts', 'status', 'completed_at', 'error_message'] as const;
type CohortRunUpdateField = typeof COHORT_RUN_UPDATE_FIELDS[number];

export function updateCohortRun(
  id: number,
  data: {
    list_id?: string;
    total_contacts?: number;
    status?: string;
    completed_at?: string;
    error_message?: string;
  }
): void {
  // Filter to only allowed fields (security: prevents SQL injection via object keys)
  const safeEntries = Object.entries(data).filter(
    ([key]) => COHORT_RUN_UPDATE_FIELDS.includes(key as CohortRunUpdateField)
  );

  if (safeEntries.length === 0) return;

  const fields = safeEntries.map(([key]) => `${key} = ?`).join(", ");
  const values = safeEntries.map(([, value]) => value);
  const stmt = db.prepare(`UPDATE cohort_runs SET ${fields} WHERE id = ?`);
  stmt.run(...values, id);
}

export function getCohortRun(id: number): CohortRun | undefined {
  return db
    .prepare("SELECT * FROM cohort_runs WHERE id = ?")
    .get(id) as CohortRun | undefined;
}

export function getCohortRuns(
  limit: number = 50,
  offset: number = 0
): CohortRun[] {
  return db
    .prepare(
      `
    SELECT * FROM cohort_runs
    ORDER BY run_at DESC
    LIMIT ? OFFSET ?
  `
    )
    .all(limit, offset) as CohortRun[];
}

// Brand Cohort Logs
export interface BrandLog {
  id: number;
  brand_name: string;
  domain: string;
  cohort_name: string;
  cohort_list_id: string | null;
  contacts_found: number;
  run_at: string;
  cohort_run_id: number | null;
}

export function createBrandLog(data: {
  brand_name: string;
  domain: string;
  cohort_name: string;
  cohort_list_id: string;
  contacts_found: number;
  cohort_run_id: number;
}): number {
  const stmt = db.prepare(`
    INSERT INTO brand_cohort_logs
    (brand_name, domain, cohort_name, cohort_list_id, contacts_found, cohort_run_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    data.brand_name,
    data.domain,
    data.cohort_name,
    data.cohort_list_id,
    data.contacts_found,
    data.cohort_run_id
  );
  return result.lastInsertRowid as number;
}

export function getBrandLogs(limit: number = 50, offset: number = 0): BrandLog[] {
  return db
    .prepare(
      `
    SELECT * FROM brand_cohort_logs
    ORDER BY run_at DESC
    LIMIT ? OFFSET ?
  `
    )
    .all(limit, offset) as BrandLog[];
}
