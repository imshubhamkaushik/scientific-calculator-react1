CREATE TABLE IF NOT EXISTS calculations (
  id SERIAL PRIMARY KEY,
  expression TEXT NOT NULL,
  result TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
