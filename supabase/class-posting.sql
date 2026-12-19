-- ============================================================================
-- Phase 4 — class posting. Run this once on the EXISTING database:
-- Supabase → SQL Editor → New query → paste this whole file → Run.
--
-- It creates one table and its policies and drops nothing: no table, no row.
-- Safe to run twice. Until it has run, the app keeps working and says class
-- posting isn't available yet.
--
-- The same SQL lives at the end of schema.sql (the table) and rls-auth.sql (the
-- policies), so a fresh setup gets it too.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Phase 4: students post due dates for their class.
--
-- A student-posted assignment is an ordinary assignments row whose created_by
-- is a student, so assignments needs no new column. The one new table records
-- classmates saying "I have this too", so one person's mistake is visible as
-- one person's claim. It shares due dates, not answers.
--
-- ---------------------------------------------------------------------------
create table if not exists assignment_confirmations (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments (id) on delete cascade,
  student_id    uuid not null references profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (assignment_id, student_id)
);
create index if not exists assignment_confirmations_assignment_idx
  on assignment_confirmations (assignment_id);

alter table assignment_confirmations enable row level security;
drop policy if exists "pilot full access — assignment_confirmations" on assignment_confirmations;
create policy "pilot full access — assignment_confirmations"
  on assignment_confirmations for all to anon, authenticated using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Phase 4: what a student may do with class posts.
--
-- Sign-in matches a profile by email (src/lib/auth.ts), so "who is asking" is
-- the profile whose email is on the session. The policies above still let any
-- signed-in user do anything; these are RESTRICTIVE, so they narrow that for
-- students only. Teachers and everyone else keep exactly what they had.
--
--   * A student may post an assignment only as themselves, for a class they
--     are enrolled in, and may change or delete only one they posted.
--   * Anyone enrolled may confirm a class's assignment once (the unique key),
--     as themselves, and may remove only their own confirmation.
-- ---------------------------------------------------------------------------
create or replace function current_profile_id() returns uuid
  language sql stable security definer set search_path = public as $$
    select id from profiles
    where lower(email) = lower(auth.jwt() ->> 'email')
    limit 1
  $$;

create or replace function current_profile_is_student() returns boolean
  language sql stable security definer set search_path = public as $$
    select coalesce(
      (select role = 'student' from profiles where id = current_profile_id()),
      false
    )
  $$;

create or replace function is_enrolled(p_class uuid) returns boolean
  language sql stable security definer set search_path = public as $$
    select exists (
      select 1 from enrollments
      where class_id = p_class and student_id = current_profile_id()
    )
  $$;

drop policy if exists "students post only to their own classes — assignments" on assignments;
create policy "students post only to their own classes — assignments"
  on assignments as restrictive for insert to authenticated
  with check (
    not current_profile_is_student()
    or (created_by = current_profile_id() and is_enrolled(class_id))
  );

drop policy if exists "students change only their own posts — assignments" on assignments;
create policy "students change only their own posts — assignments"
  on assignments as restrictive for update to authenticated
  using (not current_profile_is_student() or created_by = current_profile_id())
  with check (
    not current_profile_is_student()
    or (created_by = current_profile_id() and is_enrolled(class_id))
  );

drop policy if exists "students delete only their own posts — assignments" on assignments;
create policy "students delete only their own posts — assignments"
  on assignments as restrictive for delete to authenticated
  using (not current_profile_is_student() or created_by = current_profile_id());

drop policy if exists "pilot full access — assignment_confirmations" on assignment_confirmations;

drop policy if exists "signed in read — assignment_confirmations" on assignment_confirmations;
create policy "signed in read — assignment_confirmations"
  on assignment_confirmations for select to authenticated
  using (true);

drop policy if exists "enrolled confirm as themselves — assignment_confirmations" on assignment_confirmations;
create policy "enrolled confirm as themselves — assignment_confirmations"
  on assignment_confirmations for insert to authenticated
  with check (
    student_id = current_profile_id()
    and is_enrolled((select class_id from assignments where id = assignment_id))
  );

drop policy if exists "remove own confirmation — assignment_confirmations" on assignment_confirmations;
create policy "remove own confirmation — assignment_confirmations"
  on assignment_confirmations for delete to authenticated
  using (student_id = current_profile_id());
