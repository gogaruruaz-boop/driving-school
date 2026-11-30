-- Row Level Security (defense in depth).
--
-- The Next.js server connects with the table-owner role and performs all authorization checks
-- in application code (src/server/auth/guards.ts). RLS protects the database from direct access
-- through Supabase's public API keys (anon / authenticated): by default nothing is readable,
-- public catalog data is readable, users can read their own records, and staff access follows
-- the role_permissions table.

create or replace function public.current_role_key() returns text
language sql stable security definer set search_path = public as $$
  select role_key from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.has_permission(perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.role_permissions rp on rp.role_key = p.role_key
    where p.id = auth.uid() and p.is_active and rp.permission_key = perm
  )
$$;

create or replace function public.current_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where profile_id = auth.uid() and anonymized_at is null
$$;

create or replace function public.current_instructor_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.instructors where profile_id = auth.uid() and is_active
$$;

-- Enable RLS on every table in the public schema.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end
$$;

-- Grants and policies for Supabase's API roles (skipped on hosts where these roles cannot exist).
-- @if-roles anon authenticated
-- Never expose credentials, sessions, tokens, rate limits or raw media bytes through the API.
revoke all on public.local_credentials, public.sessions, public.password_reset_tokens,
  public.rate_limits, public.payment_webhook_events, public.audit_logs
  from anon, authenticated;

-- Public catalog (read-only for everyone).
create policy catalog_read on public.services for select to anon, authenticated using (is_active and is_public);
create policy catalog_read on public.service_durations for select to anon, authenticated using (is_active);
create policy catalog_read on public.training_locations for select to anon, authenticated using (is_active);
create policy catalog_read on public.service_locations for select to anon, authenticated using (true);
create policy catalog_read on public.vehicles for select to anon, authenticated using (is_active);
create policy catalog_read on public.vehicle_photos for select to anon, authenticated using (true);
create policy catalog_read on public.vehicle_services for select to anon, authenticated using (true);
create policy catalog_read on public.lesson_packages for select to anon, authenticated using (is_active and is_public);
create policy catalog_read on public.faqs for select to anon, authenticated using (is_active);
create policy catalog_read on public.legal_documents for select to anon, authenticated using (published_at is not null);
create policy catalog_read on public.skills for select to anon, authenticated using (is_active);
create policy catalog_read on public.mock_exam_criteria for select to anon, authenticated using (is_active);
create policy catalog_read on public.reviews for select to anon, authenticated using (status = 'published');
create policy catalog_read on public.roles for select to authenticated using (true);

-- Own profile.
create policy own_profile_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_permission('users.manage'));

-- Student-owned records.
create policy own_student on public.students for select to authenticated
  using (id = public.current_student_id() or public.has_permission('customers.view'));
create policy own_bookings on public.bookings for select to authenticated
  using (
    student_id = public.current_student_id()
    or instructor_id = public.current_instructor_id()
    or public.has_permission('bookings.view')
  );
create policy own_allocations on public.payment_allocations for select to authenticated
  using (public.has_permission('payments.view') or exists (select 1 from public.bookings b where b.id = booking_id and b.student_id = public.current_student_id()));
create policy own_payments on public.payments for select to authenticated
  using (student_id = public.current_student_id() or public.has_permission('payments.view'));
create policy own_packages on public.package_purchases for select to authenticated
  using (student_id = public.current_student_id() or public.has_permission('customers.view'));
create policy own_feedback on public.lesson_feedback for select to authenticated
  using (
    (student_id = public.current_student_id() and visible_to_student)
    or instructor_id = public.current_instructor_id()
    or public.has_permission('customers.view')
  );
create policy own_skills on public.skill_assessments for select to authenticated
  using (student_id = public.current_student_id() or public.has_permission('customers.view'));
create policy own_mock on public.mock_exam_results for select to authenticated
  using (student_id = public.current_student_id() or instructor_id = public.current_instructor_id() or public.has_permission('customers.view'));
create policy own_notifications on public.notifications for select to authenticated
  using (student_id = public.current_student_id() or profile_id = auth.uid());
create policy own_favorites on public.favorites for all to authenticated
  using (student_id = public.current_student_id())
  with check (student_id = public.current_student_id());
create policy own_waitlist on public.waiting_list_entries for select to authenticated
  using (student_id = public.current_student_id() or public.has_permission('waitlist.manage'));
create policy own_loyalty on public.loyalty_transactions for select to authenticated
  using (student_id = public.current_student_id() or public.has_permission('customers.view'));
create policy own_referrals on public.referrals for select to authenticated
  using (referrer_student_id = public.current_student_id() or public.has_permission('marketing.manage'));
create policy own_push on public.push_subscriptions for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Staff access by permission.
create policy staff_read on public.instructors for select to authenticated using (public.has_permission('instructors.view') or profile_id = auth.uid());
create policy staff_read on public.availability_schedules for select to authenticated using (public.has_permission('calendar.view'));
create policy staff_read on public.availability_exceptions for select to authenticated using (public.has_permission('calendar.view'));
create policy staff_read on public.booking_events for select to authenticated using (public.has_permission('bookings.view'));
create policy staff_read on public.customer_notes for select to authenticated using (public.has_permission('customers.notes'));
create policy staff_read on public.expenses for select to authenticated using (public.has_permission('finance.view'));
create policy staff_read on public.refunds for select to authenticated using (public.has_permission('payments.view'));
create policy staff_read on public.vehicle_maintenance for select to authenticated using (public.has_permission('fleet.view'));
create policy staff_read on public.vehicle_condition_reports for select to authenticated using (public.has_permission('fleet.view'));
create policy staff_read on public.instructor_compensation for select to authenticated
  using (public.has_permission('finance.view') or instructor_id = public.current_instructor_id());
create policy staff_read on public.promo_codes for select to authenticated using (public.has_permission('marketing.manage'));
create policy staff_read on public.gift_certificates for select to authenticated using (public.has_permission('marketing.manage'));
create policy staff_read on public.notification_templates for select to authenticated using (public.has_permission('notifications.manage'));
create policy staff_read on public.business_settings for select to authenticated using (public.has_permission('settings.manage'));
-- @end-if-roles
