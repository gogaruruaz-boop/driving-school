# TASKS — implementation checklist

Legend: `[x]` done & verified · `[~]` partially implemented (see note) · `[ ]` pending

## Milestone 0 — Project setup
- [x] Inspect repository (empty skeleton: README + .gitignore)
- [x] PROJECT_SPEC.md, CLAUDE.md, TASKS.md
- [ ] Next.js 16 + TypeScript + Tailwind 4 + next-intl scaffold
- [ ] Lint / typecheck / test / build scripts
- [ ] Environment template (.env.example)

## Milestone 1 — Database & core libraries
- [ ] SQL migrations (schema, constraints, RLS, functions)
- [ ] Migration runner + demo seed (3 vehicles, services, prices, locations, schedules, demo staff)
- [ ] DB client, time (Asia/Tbilisi), money (tetri), I18nText helpers
- [ ] Auth adapters (local + Supabase), sessions, RBAC permissions, guards
- [ ] Rate limiting, audit log

## Milestone 2 — Booking engine (Phase 1 core)
- [ ] Availability engine (vehicle, instructor, location capacity, buffers, lead time, advance limit)
- [ ] Automatic vehicle / instructor allocation (configurable strategy)
- [ ] Temporary holds + expiry, DB-level exclusion constraints
- [ ] Confirm, cancel, reschedule (policy rules), booking reference, secure manage link
- [ ] Earliest available slot, alternative suggestions, ICS + Google Calendar link
- [ ] Multi-lesson + recurring booking, repeat previous booking
- [ ] Integration tests: concurrency, double booking, cancellation, rescheduling, maintenance

## Milestone 3 — Public website (Phase 1 core)
- [ ] Design tokens, typography (Noto Sans + Noto Sans Georgian), UI components
- [ ] Header, language switcher (keeps current page, remembers choice), footer, demo banner
- [ ] Homepage sections 1–14, sticky mobile booking button
- [ ] Vehicles list with filters, vehicle detail with booking calendar
- [ ] Stage 1, Stage 2, Mock exam, Pricing, Packages, Instructors, About, FAQ, Contacts
- [ ] Booking wizard (10 steps), confirmation page, booking management page
- [ ] Legal pages (terms, privacy, cancellation)
- [ ] SEO: metadata, hreflang, canonical, sitemap, robots, JSON-LD

## Milestone 4 — Administration (Phase 1 core)
- [ ] Admin shell + navigation by permission
- [ ] Dashboard KPIs from real data with date range
- [ ] Master calendar (day/week/month, vehicle/instructor/location timelines, drag & drop)
- [ ] Bookings list/detail, manual booking, walk-in, edit, cancel, reassign
- [ ] Manual payment recording
- [ ] Fleet basics, services/prices/durations, locations, schedules, exceptions
- [ ] Business settings (booking rules, allocation strategy, brand)

## Phase 2 — Business automation
- [ ] Student portal
- [ ] Instructor portal
- [ ] CRM
- [ ] Notifications (outbox, templates, providers, reminders)
- [ ] Lesson packages
- [ ] Vehicle maintenance & fleet reminders
- [ ] Finance & expenses, reports, CSV export
- [ ] Payment provider adapters (BOG, TBC) in test mode

## Phase 3 — Advanced
- [ ] Mock examinations
- [ ] Skill tracking / learning record
- [ ] Waiting list
- [ ] Loyalty, referrals, gift certificates, promo codes
- [ ] QR check-in
- [ ] PWA (manifest, icons, service worker, offline public pages)
- [ ] Analytics (funnel, UTM attribution, consent)
- [ ] CMS with preview

## Quality
- [ ] Unit tests
- [ ] Integration tests (real Postgres)
- [ ] E2E tests (3 languages, mobile, roles)
- [ ] Production build passes
- [ ] README, deployment, integration docs
