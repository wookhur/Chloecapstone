-- ============================================================================
-- Phase 5 — the assignment market. Run this once on the EXISTING database,
-- after supabase/class-posting.sql:
-- Supabase → SQL Editor → New query → paste this whole file → Run.
--
-- It adds one column and one policy, and gives each student who posted for
-- their class a row for their own post. It drops nothing: no table, no
-- column, no row. Safe to run twice. Until it has run, the app keeps working,
-- the Market says it isn't available yet, and calendars show every class
-- assignment as before.
--
-- The column and the backfill also live at the end of schema.sql, and the
-- policy at the end of rls-auth.sql (it uses current_profile_id(), which is
-- defined there), so a fresh setup gets them too.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Phase 5: a class post goes to a market, and a student picks what applies.
--
-- assignment_confirmations already means "this classmate has this too". Under
-- Phase 5 that is the same thing as "this is on my calendar", so a row there is
-- a pick. One new column holds the student's own date for it:
--   null  = the date it was posted with
--   value = the date this student moved it to (nobody else sees it)
-- ---------------------------------------------------------------------------
alter table assignment_confirmations add column if not exists due_date date;

-- A student who posted for the class has their own post on their calendar, so
-- give every existing student post a row for its author.
insert into assignment_confirmations (assignment_id, student_id)
select a.id, a.created_by
from assignments a
join profiles p on p.id = a.created_by
where p.role = 'student'
on conflict (assignment_id, student_id) do nothing;

-- ---------------------------------------------------------------------------
-- Phase 5: moving your own copy is an update, so it needs the same rule the
-- insert and delete policies already have: only your own row.
-- ---------------------------------------------------------------------------
drop policy if exists "change own pick — assignment_confirmations" on assignment_confirmations;
create policy "change own pick — assignment_confirmations"
  on assignment_confirmations for update to authenticated
  using (student_id = current_profile_id())
  with check (student_id = current_profile_id());

-- Tell the API about the new column now rather than on its next restart.
notify pgrst, 'reload schema';
