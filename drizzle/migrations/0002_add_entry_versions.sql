CREATE TABLE public.entry_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES public.entries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX entry_versions_entry_created_idx ON public.entry_versions (entry_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entry_versions TO authenticated;
GRANT ALL ON public.entry_versions TO service_role;

ALTER TABLE public.entry_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own entry versions"
  ON public.entry_versions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own entry versions"
  ON public.entry_versions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
