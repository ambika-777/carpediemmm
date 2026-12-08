ALTER TABLE public.entries
  ADD COLUMN is_draft boolean NOT NULL DEFAULT true;

UPDATE public.entries
SET is_draft = false;

CREATE TABLE public.notebook_preferences (
  user_id uuid PRIMARY KEY,
  page_style text NOT NULL DEFAULT 'academic' CHECK (page_style IN ('academic', 'vintage', 'old-fashioned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notebook_preferences TO authenticated;
GRANT ALL ON public.notebook_preferences TO service_role;

ALTER TABLE public.notebook_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own notebook preferences"
ON public.notebook_preferences
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own notebook preferences"
ON public.notebook_preferences
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own notebook preferences"
ON public.notebook_preferences
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own notebook preferences"
ON public.notebook_preferences
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);