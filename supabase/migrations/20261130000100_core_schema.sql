-- Core relational schema for the driving school platform.
-- Conventions: uuid PKs, timestamptz in UTC, money as integer tetri (1 GEL = 100 tetri),
-- translatable text as jsonb {"ka": "...", "en": "...", "ru": "..."}.

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Media (uploaded images; Supabase Storage, database fallback, or static demo files)
-- ---------------------------------------------------------------------------
create table public.media_files (
  id uuid primary key default gen_random_uuid(),
  storage text not null check (storage in ('database', 'supabase', 'static')),
  path text,
  url text,
  mime_type text not null,
  size_bytes integer not null default 0 check (size_bytes >= 0),
  width integer,
  height integer,
  data bytea,
  alt jsonb not null default '{}'::jsonb,
  attribution text,
  is_demo boolean not null default false,
  uploaded_by uuid,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Identity, roles and permissions
-- ---------------------------------------------------------------------------
create table public.roles (
  key text primary key,
  name jsonb not null,
  is_staff boolean not null default true,
  sort_order integer not null default 0
);

create table public.permissions (
  key text primary key,
  description text not null default ''
);

create table public.role_permissions (
  role_key text not null references public.roles(key) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_key, permission_key)
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null default 'student' references public.roles(key),
  email citext unique,
  phone text,
  full_name text not null default '',
  locale text not null default 'ka' check (locale in ('ka', 'en', 'ru')),
  is_active boolean not null default true,
  mfa_enabled boolean not null default false,
  mfa_secret_enc text,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- Used only when AUTH_PROVIDER=local (Supabase Auth stores credentials itself).
create table public.local_credentials (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  password_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  ip text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index sessions_profile_idx on public.sessions(profile_id);

create table public.password_reset_tokens (
  token_hash text primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalog: services, durations/prices, locations, vehicles, instructors
-- ---------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  slug text not null unique,
  name jsonb not null,
  short_description jsonb not null default '{}'::jsonb,
  description jsonb not null default '{}'::jsonb,
  location_kind text not null check (location_kind in ('closed_course', 'city')),
  is_mock_exam boolean not null default false,
  is_active boolean not null default true,
  is_public boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger services_updated_at before update on public.services for each row execute function public.set_updated_at();

create table public.service_durations (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  transmission text check (transmission in ('manual', 'automatic')),
  duration_minutes integer not null check (duration_minutes between 15 and 480 and duration_minutes % 5 = 0),
  price_tetri integer not null check (price_tetri >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique nulls not distinct (service_id, transmission, duration_minutes)
);

create table public.training_locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null,
  address jsonb not null default '{}'::jsonb,
  description jsonb not null default '{}'::jsonb,
  kind text not null check (kind in ('closed_course', 'city', 'office')),
  capacity integer not null default 1 check (capacity between 1 and 100),
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  map_url text,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger training_locations_updated_at before update on public.training_locations for each row execute function public.set_updated_at();

create table public.service_locations (
  service_id uuid not null references public.services(id) on delete cascade,
  location_id uuid not null references public.training_locations(id) on delete cascade,
  is_default boolean not null default false,
  primary key (service_id, location_id)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  slug text not null unique,
  brand text not null,
  model text not null,
  year integer check (year is null or year between 1980 and 2100),
  transmission text not null check (transmission in ('manual', 'automatic')),
  color jsonb not null default '{}'::jsonb,
  color_hex text,
  license_plate text,
  fuel_type text check (fuel_type in ('petrol', 'diesel', 'hybrid', 'electric', 'lpg', 'cng')),
  engine text,
  seats integer not null default 5,
  mileage_km integer not null default 0 check (mileage_km >= 0),
  description jsonb not null default '{}'::jsonb,
  specs jsonb not null default '[]'::jsonb,
  render_shape text not null default 'sedan' check (render_shape in ('sedan', 'liftback', 'hatchback')),
  is_active boolean not null default true,
  is_bookable boolean not null default true,
  allocation_priority integer not null default 100,
  calendar_color text not null default '#4b5563',
  insurance_expires_on date,
  inspection_due_on date,
  service_interval_km integer,
  last_service_km integer,
  last_service_on date,
  oil_change_interval_km integer,
  last_oil_change_km integer,
  is_demo boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger vehicles_updated_at before update on public.vehicles for each row execute function public.set_updated_at();

create table public.vehicle_photos (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  media_id uuid not null references public.media_files(id) on delete cascade,
  alt jsonb not null default '{}'::jsonb,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index vehicle_photos_vehicle_idx on public.vehicle_photos(vehicle_id);

create table public.vehicle_services (
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (vehicle_id, service_id)
);

create table public.instructors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  slug text not null unique,
  display_name jsonb not null,
  bio jsonb not null default '{}'::jsonb,
  photo_media_id uuid references public.media_files(id) on delete set null,
  phone text,
  email citext,
  transmissions text[] not null default array['manual', 'automatic'],
  languages text[] not null default array['ka'],
  compensation_type text not null default 'per_lesson' check (compensation_type in ('per_lesson', 'per_hour', 'fixed_monthly')),
  compensation_rate_tetri integer not null default 0 check (compensation_rate_tetri >= 0),
  can_manage_availability boolean not null default false,
  calendar_color text not null default '#6b7280',
  is_active boolean not null default true,
  is_public boolean not null default true,
  is_demo boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger instructors_updated_at before update on public.instructors for each row execute function public.set_updated_at();

create table public.instructor_services (
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (instructor_id, service_id)
);

create table public.instructor_vehicles (
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  is_primary boolean not null default false,
  primary key (instructor_id, vehicle_id)
);

-- ---------------------------------------------------------------------------
-- Scheduling: weekly working schedules and exceptions (holidays, maintenance, blocks)
-- ---------------------------------------------------------------------------
create table public.availability_schedules (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null check (resource_type in ('business', 'location', 'instructor', 'vehicle')),
  resource_id uuid,
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = Monday ... 7 = Sunday
  start_time time not null,
  end_time time not null,
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  check ((resource_type = 'business') = (resource_id is null))
);
create index availability_schedules_resource_idx on public.availability_schedules(resource_type, resource_id);

create table public.availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null check (resource_type in ('business', 'location', 'instructor', 'vehicle')),
  resource_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null check (kind in ('holiday', 'maintenance', 'unavailable', 'sick_leave', 'vacation', 'other')),
  status text not null default 'approved' check (status in ('requested', 'approved', 'rejected')),
  reason text,
  created_by uuid references public.profiles(id) on delete set null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((resource_type = 'business') = (resource_id is null))
);
create index availability_exceptions_range_idx on public.availability_exceptions
  using gist (resource_type, resource_id, tstzrange(starts_at, ends_at, '[)'));

-- ---------------------------------------------------------------------------
-- Customers (CRM)
-- ---------------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  phone text not null,
  email citext,
  preferred_locale text not null default 'ka' check (preferred_locale in ('ka', 'en', 'ru')),
  preferred_transmission text check (preferred_transmission in ('manual', 'automatic')),
  referral_code text not null unique,
  referred_by_student_id uuid references public.students(id) on delete set null,
  consent_sms boolean not null default true,
  consent_email boolean not null default true,
  consent_whatsapp boolean not null default false,
  consent_telegram boolean not null default false,
  consent_marketing boolean not null default false,
  telegram_chat_id text,
  source text,
  utm jsonb,
  loyalty_points integer not null default 0,
  is_demo boolean not null default false,
  anonymized_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index students_phone_unique on public.students(phone) where anonymized_at is null;
create index students_name_idx on public.students(lower(full_name));
create index students_email_idx on public.students(email);
create trigger students_updated_at before update on public.students for each row execute function public.set_updated_at();

create table public.customer_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#6b7280',
  created_at timestamptz not null default now()
);

create table public.student_tags (
  student_id uuid not null references public.students(id) on delete cascade,
  tag_id uuid not null references public.customer_tags(id) on delete cascade,
  primary key (student_id, tag_id)
);

create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  visibility text not null default 'staff' check (visibility in ('staff', 'instructors')),
  created_at timestamptz not null default now()
);
create index customer_notes_student_idx on public.customer_notes(student_id);

create table public.favorites (
  student_id uuid not null references public.students(id) on delete cascade,
  target_type text not null check (target_type in ('vehicle', 'instructor')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (student_id, target_type, target_id)
);

create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete set null,
  kind text not null check (kind in ('export', 'deletion')),
  status text not null default 'requested' check (status in ('requested', 'completed', 'rejected')),
  note text,
  handled_by uuid references public.profiles(id) on delete set null,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Marketing primitives referenced by bookings
-- ---------------------------------------------------------------------------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null,
  headline jsonb not null default '{}'::jsonb,
  body jsonb not null default '{}'::jsonb,
  hero_media_id uuid references public.media_files(id) on delete set null,
  utm_campaign text,
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger campaigns_updated_at before update on public.campaigns for each row execute function public.set_updated_at();

create table public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code citext not null unique,
  description text,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  max_discount_tetri integer check (max_discount_tetri is null or max_discount_tetri > 0),
  min_order_tetri integer not null default 0,
  valid_from timestamptz,
  valid_until timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  max_uses_per_student integer check (max_uses_per_student is null or max_uses_per_student > 0),
  uses_count integer not null default 0,
  first_booking_only boolean not null default false,
  service_ids uuid[],
  transmissions text[],
  combinable boolean not null default false,
  is_active boolean not null default true,
  campaign_id uuid references public.campaigns(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('returning_customer', 'off_peak', 'last_minute', 'seasonal')),
  name jsonb not null,
  description jsonb not null default '{}'::jsonb,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  conditions jsonb not null default '{}'::jsonb,
  valid_from timestamptz,
  valid_until timestamptz,
  combinable boolean not null default false,
  priority integer not null default 0,
  is_active boolean not null default false,
  show_publicly boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);
create trigger promotions_updated_at before update on public.promotions for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Lesson packages
-- ---------------------------------------------------------------------------
create table public.lesson_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null,
  description jsonb not null default '{}'::jsonb,
  service_id uuid references public.services(id) on delete set null,
  transmission text check (transmission in ('manual', 'automatic')),
  lessons_count integer not null check (lessons_count > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  price_tetri integer not null check (price_tetri >= 0),
  validity_days integer not null default 180 check (validity_days > 0),
  is_active boolean not null default true,
  is_public boolean not null default true,
  is_demo boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger lesson_packages_updated_at before update on public.lesson_packages for each row execute function public.set_updated_at();

create table public.package_purchases (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.lesson_packages(id),
  student_id uuid not null references public.students(id) on delete cascade,
  lessons_total integer not null check (lessons_total > 0),
  lessons_used integer not null default 0 check (lessons_used >= 0),
  price_tetri integer not null check (price_tetri >= 0),
  status text not null default 'pending_payment' check (status in ('pending_payment', 'active', 'exhausted', 'expired', 'cancelled', 'refunded')),
  purchased_at timestamptz,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (lessons_used <= lessons_total)
);
create index package_purchases_student_idx on public.package_purchases(student_id);

-- ---------------------------------------------------------------------------
-- Bookings. A checkout hold is a booking in status 'hold' so that holds and confirmed
-- bookings are protected by the same exclusion constraints.
-- ---------------------------------------------------------------------------
create table public.booking_series (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete set null,
  rule jsonb not null,
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  student_id uuid references public.students(id) on delete set null,
  service_id uuid not null references public.services(id),
  vehicle_id uuid not null references public.vehicles(id),
  instructor_id uuid not null references public.instructors(id),
  location_id uuid not null references public.training_locations(id),
  transmission text not null check (transmission in ('manual', 'automatic')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  duration_minutes integer generated always as ((extract(epoch from (ends_at - starts_at)) / 60)::integer) stored,
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 240),
  block_range tstzrange not null,
  status text not null default 'hold'
    check (status in ('hold', 'pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'expired')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'partially_paid', 'paid', 'refunded', 'partially_refunded')),
  payment_method text check (payment_method in ('on_site', 'online', 'package', 'gift_certificate')),
  price_tetri integer not null check (price_tetri >= 0),
  discount_tetri integer not null default 0 check (discount_tetri >= 0),
  total_tetri integer not null check (total_tetri >= 0),
  paid_tetri integer not null default 0,
  refunded_tetri integer not null default 0,
  deposit_tetri integer not null default 0,
  currency text not null default 'GEL',
  pricing jsonb not null default '{}'::jsonb,
  promo_code_id uuid references public.promo_codes(id) on delete set null,
  package_purchase_id uuid references public.package_purchases(id) on delete set null,
  hold_token_hash text,
  hold_expires_at timestamptz,
  manage_token_hash text,
  manage_token_version integer not null default 1,
  checkin_token_hash text unique,
  group_id uuid,
  series_id uuid references public.booking_series(id) on delete set null,
  rescheduled_from_id uuid references public.bookings(id) on delete set null,
  reschedule_count integer not null default 0,
  vehicle_preference text not null default 'any' check (vehicle_preference in ('any', 'specific')),
  instructor_preference text not null default 'any' check (instructor_preference in ('any', 'specific')),
  source text not null default 'web' check (source in ('web', 'portal', 'admin', 'walk_in', 'phone', 'waitlist', 'campaign')),
  utm jsonb,
  locale text not null default 'ka' check (locale in ('ka', 'en', 'ru')),
  customer_notes text,
  internal_notes text,
  needs_attention boolean not null default false,
  attention_reason text,
  confirmed_at timestamptz,
  checked_in_at timestamptz,
  checked_in_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  completed_at timestamptz,
  no_show_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancelled_by_role text check (cancelled_by_role in ('student', 'staff', 'system')),
  cancellation_reason text,
  late_cancellation boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (status in ('hold', 'expired') or student_id is not null),
  check (status <> 'hold' or hold_expires_at is not null)
);

create or replace function public.bookings_compute_block_range() returns trigger
language plpgsql as $$
begin
  new.block_range := tstzrange(new.starts_at, new.ends_at + make_interval(mins => new.buffer_minutes), '[)');
  return new;
end
$$;

create trigger bookings_block_range
  before insert or update of starts_at, ends_at, buffer_minutes on public.bookings
  for each row execute function public.bookings_compute_block_range();
create trigger bookings_updated_at before update on public.bookings for each row execute function public.set_updated_at();

-- Database-level double-booking prevention: a vehicle or an instructor can never have two
-- overlapping active reservations (including checkout holds and the configured buffer).
alter table public.bookings add constraint bookings_vehicle_no_overlap
  exclude using gist (vehicle_id with =, block_range with &&)
  where (status in ('hold', 'pending', 'confirmed', 'in_progress'));

alter table public.bookings add constraint bookings_instructor_no_overlap
  exclude using gist (instructor_id with =, block_range with &&)
  where (status in ('hold', 'pending', 'confirmed', 'in_progress'));

create index bookings_starts_idx on public.bookings(starts_at);
create index bookings_student_idx on public.bookings(student_id);
create index bookings_status_idx on public.bookings(status);
create index bookings_location_range_idx on public.bookings using gist (location_id, block_range);
create index bookings_group_idx on public.bookings(group_id);
create index bookings_manage_token_idx on public.bookings(manage_token_hash);
create index bookings_hold_idx on public.bookings(hold_expires_at) where status = 'hold';

create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  type text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index booking_events_booking_idx on public.booking_events(booking_id);

create table public.package_redemptions (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.package_purchases(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);
create unique index package_redemptions_active_booking on public.package_redemptions(booking_id) where reversed_at is null;

create table public.promo_code_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.promo_codes(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  student_id uuid references public.students(id) on delete set null,
  amount_tetri integer not null default 0,
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);
create index promo_code_redemptions_code_idx on public.promo_code_redemptions(promo_code_id);

-- ---------------------------------------------------------------------------
-- Gift certificates, payments, refunds
-- ---------------------------------------------------------------------------
create table public.gift_certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  initial_tetri integer not null check (initial_tetri > 0),
  balance_tetri integer not null check (balance_tetri >= 0),
  currency text not null default 'GEL',
  purchaser_name text,
  purchaser_phone text,
  purchaser_email citext,
  recipient_name text,
  message text,
  status text not null default 'pending_payment' check (status in ('pending_payment', 'active', 'redeemed', 'expired', 'cancelled')),
  expires_at timestamptz,
  issued_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (balance_tetri <= initial_tetri)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  student_id uuid references public.students(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  package_purchase_id uuid references public.package_purchases(id) on delete set null,
  gift_certificate_id uuid references public.gift_certificates(id) on delete set null,
  purpose text not null check (purpose in ('booking', 'deposit', 'package', 'gift_certificate', 'other')),
  method text not null check (method in ('cash', 'card_on_site', 'bank_transfer', 'online', 'gift_certificate')),
  provider text not null check (provider in ('manual', 'test', 'bog', 'tbc')),
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed', 'cancelled', 'expired')),
  amount_tetri integer not null check (amount_tetri > 0),
  refunded_tetri integer not null default 0 check (refunded_tetri >= 0),
  currency text not null default 'GEL',
  provider_order_id text,
  provider_payment_id text,
  redirect_url text,
  idempotency_key text unique,
  is_test boolean not null default false,
  recorded_by uuid references public.profiles(id) on delete set null,
  paid_at timestamptz,
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id),
  check (refunded_tetri <= amount_tetri)
);
create index payments_booking_idx on public.payments(booking_id);
create index payments_student_idx on public.payments(student_id);
create index payments_paid_at_idx on public.payments(paid_at);
create trigger payments_updated_at before update on public.payments for each row execute function public.set_updated_at();

create table public.payment_allocations (
  payment_id uuid not null references public.payments(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount_tetri integer not null check (amount_tetri > 0),
  primary key (payment_id, booking_id)
);
create index payment_allocations_booking_idx on public.payment_allocations(booking_id);

create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  payload jsonb not null,
  signature_valid boolean not null default false,
  processed_at timestamptz,
  error text,
  received_at timestamptz not null default now(),
  unique (provider, event_key)
);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount_tetri integer not null check (amount_tetri > 0),
  reason text,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  provider_refund_id text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.gift_certificate_redemptions (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.gift_certificates(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  payment_id uuid references public.payments(id) on delete set null,
  amount_tetri integer not null check (amount_tetri > 0),
  created_at timestamptz not null default now(),
  reversed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Learning record: skills, lesson feedback, mock examinations
-- ---------------------------------------------------------------------------
create table public.skills (
  key text primary key,
  name jsonb not null,
  description jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.lesson_feedback (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  instructor_id uuid references public.instructors(id) on delete set null,
  summary text,
  strengths text,
  improvements text,
  next_topics text,
  readiness text check (readiness in ('not_ready', 'developing', 'nearly_ready', 'ready')),
  visible_to_student boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger lesson_feedback_updated_at before update on public.lesson_feedback for each row execute function public.set_updated_at();

create table public.skill_assessments (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.lesson_feedback(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  skill_key text not null references public.skills(key) on delete cascade,
  level smallint not null check (level between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  unique (feedback_id, skill_key)
);
create index skill_assessments_student_idx on public.skill_assessments(student_id, skill_key);

create table public.mock_exam_criteria (
  key text primary key,
  name jsonb not null,
  category text not null default 'general',
  severity text not null check (severity in ('minor', 'major', 'critical')),
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.mock_exam_results (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  instructor_id uuid references public.instructors(id) on delete set null,
  duration_minutes integer,
  outcome text not null check (outcome in ('ready', 'needs_practice', 'not_ready')),
  minor_count integer not null default 0,
  major_count integer not null default 0,
  critical_count integer not null default 0,
  comment text,
  recommended_lessons integer not null default 0 check (recommended_lessons between 0 and 50),
  recommended_topics text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger mock_exam_results_updated_at before update on public.mock_exam_results for each row execute function public.set_updated_at();

create table public.mock_exam_mistakes (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null references public.mock_exam_results(id) on delete cascade,
  criterion_key text not null references public.mock_exam_criteria(key) on delete cascade,
  count integer not null default 1 check (count > 0),
  note text,
  unique (result_id, criterion_key)
);

-- ---------------------------------------------------------------------------
-- Fleet operations and finance
-- ---------------------------------------------------------------------------
create table public.expense_categories (
  key text primary key,
  name jsonb not null,
  is_vehicle_related boolean not null default false,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  category_key text not null references public.expense_categories(key),
  vehicle_id uuid references public.vehicles(id) on delete set null,
  instructor_id uuid references public.instructors(id) on delete set null,
  amount_tetri integer not null check (amount_tetri > 0),
  incurred_on date not null,
  description text,
  vendor text,
  payment_method text,
  receipt_media_id uuid references public.media_files(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_incurred_idx on public.expenses(incurred_on);
create index expenses_vehicle_idx on public.expenses(vehicle_id);
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();

create table public.vehicle_maintenance (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  type text not null check (type in ('service', 'oil_change', 'tires', 'inspection', 'insurance', 'repair', 'cleaning', 'other')),
  title text,
  performed_on date not null,
  mileage_km integer,
  cost_tetri integer not null default 0 check (cost_tetri >= 0),
  vendor text,
  notes text,
  next_due_on date,
  next_due_km integer,
  expense_id uuid references public.expenses(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index vehicle_maintenance_vehicle_idx on public.vehicle_maintenance(vehicle_id, performed_on desc);

create table public.vehicle_condition_reports (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  reported_by uuid references public.profiles(id) on delete set null,
  severity text not null check (severity in ('info', 'minor', 'major', 'critical')),
  category text not null default 'other',
  description text not null,
  mileage_km integer,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  resolution_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.vehicle_mileage_logs (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  mileage_km integer not null check (mileage_km >= 0),
  source text not null default 'manual',
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now()
);

create table public.instructor_compensation (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  lessons_count integer not null default 0,
  minutes_total integer not null default 0,
  amount_tetri integer not null check (amount_tetri >= 0),
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid')),
  paid_at timestamptz,
  expense_id uuid references public.expenses(id) on delete set null,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (instructor_id, period_start, period_end),
  check (period_end >= period_start)
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  channel text not null check (channel in ('sms', 'email', 'whatsapp', 'telegram', 'push', 'in_app')),
  locale text not null check (locale in ('ka', 'en', 'ru')),
  subject text,
  body text not null,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (key, channel, locale)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_kind text not null check (recipient_kind in ('student', 'staff')),
  student_id uuid references public.students(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  channel text not null check (channel in ('sms', 'email', 'whatsapp', 'telegram', 'push', 'in_app')),
  template_key text not null,
  locale text not null default 'ka',
  to_address text,
  subject text,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'skipped', 'cancelled')),
  dedupe_key text unique,
  scheduled_for timestamptz not null default now(),
  attempts integer not null default 0,
  last_error text,
  provider text,
  provider_message_id text,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_dispatch_idx on public.notifications(status, scheduled_for);
create index notifications_student_idx on public.notifications(student_id, created_at desc);
create index notifications_profile_idx on public.notifications(profile_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Waiting list, reviews, loyalty, referrals
-- ---------------------------------------------------------------------------
create table public.waiting_list_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  transmission text not null check (transmission in ('manual', 'automatic')),
  vehicle_id uuid references public.vehicles(id) on delete set null,
  instructor_id uuid references public.instructors(id) on delete set null,
  duration_minutes integer not null,
  preferred_date date not null,
  time_from time not null,
  time_to time not null,
  status text not null default 'active' check (status in ('active', 'offered', 'booked', 'expired', 'cancelled')),
  priority integer not null default 0,
  offered_booking_id uuid references public.bookings(id) on delete set null,
  offer_token_hash text unique,
  offer_expires_at timestamptz,
  manage_token_hash text unique,
  locale text not null default 'ka',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (time_to > time_from)
);
create index waiting_list_match_idx on public.waiting_list_entries(status, preferred_date);
create trigger waiting_list_updated_at before update on public.waiting_list_entries for each row execute function public.set_updated_at();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  instructor_id uuid references public.instructors(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  rating_instructor smallint not null check (rating_instructor between 1 and 5),
  rating_cleanliness smallint not null check (rating_cleanliness between 1 and 5),
  rating_overall smallint not null check (rating_overall between 1 and 5),
  comment text,
  display_name text not null,
  locale text not null default 'ka',
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected', 'hidden')),
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  moderation_note text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  reason text not null,
  reporter_hash text,
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_student_id uuid not null references public.students(id) on delete cascade,
  referred_student_id uuid not null unique references public.students(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'qualified', 'rewarded', 'rejected')),
  qualifying_booking_id uuid references public.bookings(id) on delete set null,
  referrer_points integer not null default 0,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (referrer_student_id <> referred_student_id)
);

create table public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  points integer not null check (points <> 0),
  kind text not null check (kind in ('earn_lesson', 'earn_referral', 'redeem', 'adjust', 'expire', 'reverse')),
  booking_id uuid references public.bookings(id) on delete set null,
  note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index loyalty_earn_once_per_booking on public.loyalty_transactions(booking_id) where kind = 'earn_lesson';
create index loyalty_student_idx on public.loyalty_transactions(student_id);

-- ---------------------------------------------------------------------------
-- Content management, settings, audit, analytics, rate limiting, calendar feeds
-- ---------------------------------------------------------------------------
create table public.content_entries (
  key text primary key,
  value jsonb not null,
  draft_value jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  published_by uuid references public.profiles(id) on delete set null
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question jsonb not null,
  answer jsonb not null,
  category text not null default 'general',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger faqs_updated_at before update on public.faqs for each row execute function public.set_updated_at();

create table public.legal_documents (
  key text primary key check (key in ('terms', 'privacy', 'cancellation')),
  title jsonb not null,
  body jsonb not null,
  draft_body jsonb,
  version integer not null default 1,
  is_template boolean not null default true,
  published_at timestamptz,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.business_settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  draft_data jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigserial primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create table public.analytics_events (
  id bigserial primary key,
  session_id text,
  event text not null,
  path text,
  locale text,
  properties jsonb not null default '{}'::jsonb,
  utm jsonb,
  referrer text,
  created_at timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events(created_at, event);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table public.calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  scope text not null check (scope in ('all', 'vehicle', 'instructor', 'location')),
  resource_id uuid,
  label text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
