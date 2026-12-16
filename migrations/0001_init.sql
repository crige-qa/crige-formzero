CREATE TABLE forms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_by TEXT, -- email of the signed-in Crige user
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE INDEX idx_forms_created_at ON forms(created_at);

CREATE TABLE submissions (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    data TEXT NOT NULL, -- JSON stored as TEXT
    created_at INTEGER NOT NULL,
    FOREIGN KEY (form_id) REFERENCES forms(id) ON DELETE CASCADE
);
CREATE INDEX idx_submissions_form_created ON submissions(form_id, created_at);

-- Email notifications through Resend (one row, id = 'global').
CREATE TABLE settings (
    id TEXT PRIMARY KEY,
    resend_api_key TEXT,
    from_email TEXT,
    to_email TEXT,
    updated_at INTEGER NOT NULL
);

-- Random salt for hashing visitor IP addresses.
CREATE TABLE app_secrets (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE rate_limits (
    ip_hash TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    count INTEGER NOT NULL,
    PRIMARY KEY (ip_hash, window_start)
);
