-- Lexora Supabase schema (persistence phase — drafted, not yet wired).
--
-- Tables mirror the TypeScript types one-to-one:
--   Collection        -> collections
--   VocabularyWord    -> words (minus schedule, which lives in review_state)
--   ReviewSchedule    -> review_state (one row per word, per user)
--   ReviewLogEntry    -> review_log (append-only history)
--
-- To use: create a Supabase project, run this file in the SQL editor,
-- then set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (see .env.example).
-- The anon key is safe in the browser BECAUSE row-level security is on:
-- every policy below restricts rows to their owner (user_id = auth.uid()).

create table if not exists public.collections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  short_name  text not null,
  description text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.words (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection_id    uuid references public.collections (id) on delete set null,
  term             text not null,
  phonetic         text not null default '',
  part_of_speech   text not null check (part_of_speech in ('noun', 'verb', 'adjective', 'adverb', 'phrase')),
  definition       text not null,
  example_sentence text not null default '',
  synonyms         text[] not null default '{}',
  collocations     text[] not null default '{}',
  -- {term, note} or null — see VocabularyWord.confusingWith
  confusing_with   jsonb,
  added_at         date not null default current_date,
  created_at       timestamptz not null default now()
);

create table if not exists public.review_state (
  word_id          uuid primary key references public.words (id) on delete cascade,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  state            text not null default 'new' check (state in ('new', 'learning', 'review', 'relearning')),
  due_at           timestamptz,
  interval_days    int not null default 0,
  ease_factor      numeric(4, 2) not null default 2.50,
  repetitions      int not null default 0,
  lapses           int not null default 0,
  last_reviewed_at timestamptz,
  review_count     int not null default 0
);

create table if not exists public.review_log (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word_id          uuid not null references public.words (id) on delete cascade,
  reviewed_at      timestamptz not null,
  rating           text not null check (rating in ('again', 'hard', 'good', 'easy')),
  state_before     text not null,
  state_after      text not null,
  interval_before_days int not null,
  interval_after_days  int not null,
  ease_before      numeric(4, 2) not null,
  ease_after       numeric(4, 2) not null,
  due_at_before    timestamptz,
  due_at_after     timestamptz
);

create index if not exists review_state_user_due_idx
  on public.review_state (user_id, due_at);
create index if not exists review_log_user_reviewed_idx
  on public.review_log (user_id, reviewed_at desc);
create index if not exists words_user_collection_idx
  on public.words (user_id, collection_id);

alter table public.collections  enable row level security;
alter table public.words        enable row level security;
alter table public.review_state enable row level security;
alter table public.review_log   enable row level security;

-- Owner-only access for all four tables (same policy shape each time).
do $$
declare
  table_name text;
begin
  foreach table_name in array array['collections', 'words', 'review_state', 'review_log'] loop
    execute format(
      'drop policy if exists "owner_all" on public.%I', table_name
    );
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())',
      table_name
    );
  end loop;
end $$;
