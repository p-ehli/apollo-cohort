-- Preset job titles with personas
CREATE TABLE IF NOT EXISTS preset_job_titles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL UNIQUE,
  is_default BOOLEAN NOT NULL DEFAULT 1,
  persona TEXT NOT NULL CHECK(persona IN ('CEO', 'CMO', 'Marketing Ops', 'Franchise Ops')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Cohort runs tracking
CREATE TABLE IF NOT EXISTS cohort_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cohort_name TEXT NOT NULL,
  list_id TEXT,
  total_contacts INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('pending', 'processing', 'completed', 'failed')),
  job_titles TEXT NOT NULL,
  run_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  error_message TEXT
);

-- Brand-specific cohort logs
CREATE TABLE IF NOT EXISTS brand_cohort_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  brand_name TEXT NOT NULL,
  domain TEXT NOT NULL,
  cohort_name TEXT NOT NULL,
  cohort_list_id TEXT,
  contacts_found INTEGER NOT NULL DEFAULT 0,
  run_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cohort_run_id INTEGER,
  FOREIGN KEY (cohort_run_id) REFERENCES cohort_runs(id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_cohort_runs_status ON cohort_runs(status);
CREATE INDEX IF NOT EXISTS idx_cohort_runs_run_at ON cohort_runs(run_at DESC);
CREATE INDEX IF NOT EXISTS idx_brand_logs_cohort_name ON brand_cohort_logs(cohort_name);
CREATE INDEX IF NOT EXISTS idx_brand_logs_domain ON brand_cohort_logs(domain);
CREATE INDEX IF NOT EXISTS idx_brand_logs_run_at ON brand_cohort_logs(run_at DESC);
