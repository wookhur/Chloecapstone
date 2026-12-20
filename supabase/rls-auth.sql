-- ---------------------------------------------------------------------------
-- Lock the database to signed-in users.
--
-- Run this AFTER schema.sql, once sign-in is switched on (Supabase → Auth, and
-- VITE_SUPABASE_* set for the site). It replaces the open pilot policies with
-- ones that only the `authenticated` role can use, so a leaked anon key reads
-- nothing.
--
-- Do not run it while the site is still meant to be explorable without an
-- account — every request would come back empty.
--
-- Profiles keep one narrow anon read: sign-in has to look up which profile an
-- email belongs to, and that lookup happens before the session exists.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'classes', 'enrollments', 'assignments', 'completions',
    'announcements', 'discussion_topics', 'discussion_posts',
    'practice_quizzes', 'practice_questions', 'files', 'calendar_events',
    'meeting_requests', 'counselor_slots', 'guardianships'
  ]
  loop
    execute format('drop policy if exists "pilot full access — %s" on %I', t, t);
    execute format('drop policy if exists "signed in — %s" on %I', t, t);
    execute format(
      'create policy "signed in — %s" on %I for all to authenticated using (true) with check (true)',
      t, t
    );
  end loop;
end $$;

drop policy if exists "sign-in lookup — profiles" on profiles;
create policy "sign-in lookup — profiles"
  on profiles for select to anon
  using (true);

-- Storage follows the same rule: handouts are for people with an account.
drop policy if exists "pilot read — course files" on storage.objects;
drop policy if exists "pilot write — course files" on storage.objects;
drop policy if exists "pilot delete — course files" on storage.objects;

drop policy if exists "signed in read — course files" on storage.objects;
create policy "signed in read — course files"
  on storage.objects for select to authenticated
  using (bucket_id = 'course-files');

drop policy if exists "signed in write — course files" on storage.objects;
create policy "signed in write — course files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'course-files');

drop policy if exists "signed in delete — course files" on storage.objects;
create policy "signed in delete — course files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'course-files');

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

-- ---------------------------------------------------------------------------
-- Phase 5: moving your own copy is an update, so it needs the same rule the
-- insert and delete policies already have: only your own row.
-- ---------------------------------------------------------------------------
drop policy if exists "change own pick — assignment_confirmations" on assignment_confirmations;
create policy "change own pick — assignment_confirmations"
  on assignment_confirmations for update to authenticated
  using (student_id = current_profile_id())
  with check (student_id = current_profile_id());
