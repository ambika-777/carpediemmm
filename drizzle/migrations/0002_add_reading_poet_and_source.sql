CREATE TYPE public.entry_type AS ENUM ('poem', 'journal', 'reading');
ALTER TABLE public.entries ADD COLUMN poet text, ADD COLUMN source text;
ALTER TABLE public.entries DROP CONSTRAINT entries_type_check;
ALTER TABLE public.entries ADD CONSTRAINT entries_type_check CHECK (type IN ('poem', 'journal', 'reading'));
