# PROJECT SPECIFICATION — Premium Driving School Booking Platform

> Source of truth for product requirements. Saved verbatim (lightly formatted) from the owner's brief.
> Implementation status lives in `TASKS.md`; engineering conventions live in `CLAUDE.md`.

Act as a senior full-stack engineer, software architect, product designer, UX/UI specialist, and SaaS product manager.
Build a complete commercial driving school management and booking platform for the Georgian market.

Do not create a basic landing page. Build a real, functional, scalable web application with a premium public website, intelligent booking system, student portal, instructor portal, CRM, fleet management, financial management, and administration dashboard.

## 1. Business information

The driving school provides **practical driving lessons only**.

Services:

- Stage 1 — closed training course practice.
- Stage 2 — city driving practice.
- Mock practical examinations.
- Individual practical lessons.
- Practical lesson packages.

Initial fleet:

| Vehicle ID | Model | Year | Transmission |
|---|---|---|---|
| 001 | Škoda Octavia | 2009 | Manual |
| 002 | Volkswagen Jetta | configurable | Automatic |
| 003 | Volkswagen Jetta | configurable | Automatic |

- Treat every vehicle as an independent bookable resource, even if two vehicles are identical models.
- All vehicle photographs, colors, license plates, prices, descriptions, availability, and specifications must be editable through the administration panel.
- Do not invent actual business information. Use clearly labeled demonstration content until the owner provides real information.

## 2. Visual design — HIGHEST PRIORITY

The public website must visually resemble a premium modern Rent a Car platform. Use the supplied car rental website reference as the primary visual direction. Do not use traditional driving school templates.

Design characteristics: premium automotive aesthetic; modern editorial layout; large vehicle photography; white and neutral light-gray backgrounds; graphite typography; restrained, configurable brand accent color; elegant vehicle cards; generous whitespace; strong visual hierarchy; modern booking search bar; refined calendar interface; consistent spacing; subtle shadows; smooth micro-interactions; sophisticated typography; responsive layouts; premium mobile experience.

Avoid: generic AI-generated landing pages; excessive gradients; excessive rounded cards; cartoon illustrations; unnecessary icons; oversized headlines; fake testimonials; fake statistics; excessive marketing copy; emoji in the interface; unnecessary animations.

Use realistic automotive photography with consistent lighting and perspective. Allow the administrator to replace all photographs without modifying code. Create reusable design tokens for colors, typography, spacing, borders, shadows, and component states.

## 3. Multilingual system

Exactly three languages, in this order:

1. ქართული — Georgian (KA)
2. English — English (EN)
3. Русский — Russian (RU)

- Georgian is the primary and default language. First-time visitors must always see Georgian.
- Localized routes: `/ka`, `/en`, `/ru`.
- Remember language preferences and preserve the current page when switching languages.
- Translate the complete application: public website, booking process, calendars, vehicle information, student dashboard, instructor dashboard, administration dashboard, notifications, SMS templates, emails, validation messages, error states, legal pages, SEO metadata.
- Use natural, professionally written Georgian.
- Use typography with excellent Georgian, Latin, and Cyrillic support (e.g. Noto Sans Georgian with compatible fallback fonts).
- Georgian Lari (₾). Asia/Tbilisi timezone. Locale-aware date and time formatting.

## 4. Public website

Pages: Homepage; Vehicles; Individual vehicle details; Stage 1 practice; Stage 2 practice; Mock examinations; Pricing; Lesson packages; Instructors; About us; FAQ; Contacts; Booking; Booking management; Student portal; Terms and conditions; Privacy policy; Cancellation policy.

Homepage layout:

1. Premium navigation header.
2. Automotive hero section.
3. Integrated car rental-style booking search bar.
4. Available vehicles.
5. Earliest available lesson.
6. Stage 1 and Stage 2 service cards.
7. Lesson packages.
8. Instructor profiles.
9. How booking works.
10. Verified student reviews.
11. Frequently asked questions.
12. Training locations.
13. Contact information.
14. Premium footer.

Add a sticky mobile booking button. Keep the homepage focused on converting visitors into customers.

## 5. Intelligent booking engine

Booking flow:

1. Select manual or automatic transmission.
2. Select Stage 1, Stage 2, or mock examination.
3. Select a specific vehicle or any available vehicle.
4. Select a specific instructor or any available instructor.
5. Select lesson duration.
6. Select date and time.
7. Enter name and phone number.
8. Review booking details.
9. Select payment method.
10. Confirm booking.

Guest booking must be supported. Do not require registration before booking. Allow account creation after successful booking.

Features: real-time availability; vehicle-specific schedules; instructor-specific schedules; training location schedules and capacity; earliest available appointment; automatic vehicle allocation; automatic instructor allocation; multi-lesson booking; recurring lesson booking; repeat previous booking; favorite vehicles; favorite instructors; configurable lesson durations; configurable booking buffers; same-day booking rules; advance booking limits; minimum cancellation notice; configurable rescheduling rules; temporary booking holds during checkout; automatic expiration of unused booking holds; waiting list; alternative slot recommendations; booking reference numbers; secure booking management links; add to Google Calendar or Apple Calendar using calendar links or ICS files.

- When both automatic Volkswagen Jetta vehicles are available, automatically allocate an appropriate vehicle according to administrator-configurable rules.
- If a preferred vehicle is unavailable, recommend another compatible available vehicle.
- Prevent double booking at database level.
- Check simultaneous availability of: vehicle; instructor; training location or location capacity; lesson duration; buffer period.
- Use database transactions and concurrency-safe booking logic. Never rely exclusively on frontend availability checks.

## 6. Vehicle cards

Premium car-rental-style cards with: large vehicle photograph; brand and model; manufacturing year (when known); transmission; available lesson stages; lesson duration; price per lesson; next available appointment; availability indicator; Book now button; View details button.

Filtering by: manual/automatic; lesson stage; date; time; price; availability.

Vehicle detail pages include photographs, configurable specifications, available services, instructor assignments, and booking calendar.

## 7. Student portal

Mobile-first dashboard: upcoming lessons; previous lessons; cancel and reschedule; book another lesson; repeat previous booking; favorite instructors; favorite vehicles; payment history; lesson package balance; digital receipts; gift certificates; loyalty points; referral code; notifications; instructor feedback; personal progress; profile settings; privacy controls.

Digital learning record tracking instructor-assessed practical skills: vehicle control; starting and stopping; steering; parking; reverse driving; hill starts; mirror usage; lane positioning; lane changing; roundabouts; intersections; road awareness; urban driving; driving confidence; overall practical readiness.

- Understandable progress indicators.
- Instructors add specific feedback and recommended topics for the next lesson.
- Exam readiness is an instructor assessment, not a guaranteed probability of passing.

## 8. Mock exam system

Separate mock practical examination service: configurable exam duration; configurable evaluation criteria; instructor evaluation form; recorded mistakes; instructor comments; overall assessment; historical results; recommended follow-up lessons. Do not present mock results as official government examination results.

## 9. Instructor portal

Mobile-friendly. Instructors can: view today's lessons; weekly and monthly schedules; see assigned vehicles; view assigned students; access relevant previous lesson notes; confirm student attendance; confirm lesson start and completion; mark no-shows; add feedback; complete skill assessment forms; complete mock examination evaluations; request holidays; manage availability (subject to permissions); report vehicle issues; view assigned lesson statistics. Restrict instructors to authorized student and booking information.

## 10. Administration dashboard

Overview: today's bookings; upcoming bookings; today's / weekly / monthly revenue; expenses; estimated operating profit; completed lessons; cancelled lessons; no-shows; new customers; returning customers; instructor utilization; vehicle utilization; peak booking hours; booking conversion rate; outstanding payments; package sales; revenue by lesson stage; revenue by transmission type; revenue by vehicle.

Configurable date-range filters. Use actual database data. Clearly distinguish confirmed revenue, outstanding payments, refunds, and operating profit estimates.

## 11. Master calendar

Views: day; week; month; vehicle timeline; instructor timeline; training location timeline. Display each of the three vehicles independently.

Booking statuses: Pending; Confirmed; Paid; In progress; Completed; Cancelled; No-show; Maintenance; Unavailable — color coded with accessible text labels.

Support: drag-and-drop rescheduling; server-side conflict validation; manual booking creation; walk-in customer registration; booking editing; booking cancellation; vehicle reassignment; instructor reassignment; blocking unavailable hours; repeating working schedules; holidays; maintenance periods; search; filters; calendar synchronization.

Do not expose student names or personal information on public calendars.

## 12. Customer CRM

Customer database; search by name or phone; booking history; total completed lessons; payment history; lesson package balance; instructor feedback; activity history; customer tags; authorized internal notes; cancellation history; no-show history; referral information; communication preferences; customer data export and deletion workflows. Detect possible duplicate customer records. Protect personal information.

## 13. Fleet management

Vehicle profiles; photographs; transmission; license plate; manufacturing year; current mileage; assigned instructors; availability; daily utilization; total completed lessons; revenue generated; fuel expenses; maintenance expenses; service history; oil change records; tire replacement records; inspection reminders; insurance expiration reminders; vehicle condition reports; maintenance reminders based on mileage or date; vehicle downtime; maintenance calendar.

- Automatically exclude vehicles from booking during maintenance.
- If an already-booked vehicle becomes unavailable, notify the administrator and provide compatible reassignment options.
- Never silently change a confirmed booking.

## 14. Finance and expense management

Track: cash payments; online payments; deposits; outstanding payments; refunds; lesson package sales; gift certificate sales; fuel expenses; vehicle maintenance expenses; instructor compensation; advertising expenses; rent; other configurable expenses.

Reports: daily revenue; monthly revenue; revenue by vehicle; by instructor; by lesson type; cost per completed lesson; operating profit estimates; revenue trends; expense breakdown; vehicle profitability; outstanding payments. CSV export.

Label internal financial reports as management reports, not official accounting or tax documents.

## 15. Payments

Support: payment on site; cash; online payment; optional deposit; prepaid lesson packages; gift certificate redemption; manual payment recording by authorized staff.

Prepare payment provider adapters for Bank of Georgia and TBC Bank, using official provider documentation. Never simulate successful real payments.

Implement: secure payment sessions; verified webhooks; idempotency; payment status reconciliation; refund tracking; payment reference numbers; electronic payment confirmations. Keep payment functionality in clearly labeled test mode until real merchant credentials are configured.

## 16. Marketing and customer retention

Optional configurable modules: lesson packages; package discounts; promotional codes; gift certificates; referral programs; loyalty rewards; returning customer discounts; off-peak discounts; last-minute availability discounts; seasonal promotions; campaign landing pages; UTM tracking; booking source attribution.

Administrator configures expiration dates, eligibility rules, usage limits, and discount combinations. Show transparent final prices before confirmation. Never use fake countdown timers, fake scarcity, or misleading discounts.

## 17. Notifications

Extensible notification center: booking confirmation; reminder 24 hours before; reminder 1 hour before; cancellation; rescheduling; vehicle reassignment; payment confirmation; waiting list availability; package expiration; package balance reminders; instructor schedule changes; vehicle maintenance reminders.

Integrations prepared for SMS, Email, optional WhatsApp Business, optional Telegram, Web push. Respect consent and communication preferences. Avoid duplicates. Administrator-editable templates in Georgian, English, and Russian. Mock providers in development.

## 18. QR check-in

Booking-specific QR code. Authorized instructors or administrators scan it to confirm attendance. Manual attendance confirmation as fallback. QR codes must not expose personal information and must not grant unauthorized access.

## 19. Waiting list

Customers join when their preferred time is unavailable, specifying transmission, lesson stage, vehicle, date, time range. When a suitable appointment becomes available, notify eligible customers according to configurable priority rules. Prevent multiple customers from receiving confirmed reservations for the same slot.

## 20. Reviews and feedback

Verified customers review completed lessons: instructor rating; vehicle cleanliness rating; overall experience rating; written feedback; administrative moderation; review reporting. Only eligible completed bookings. Never generate fake reviews.

## 21. Website content management

Owner edits without code: business name; logo; brand colors; hero photographs; vehicle photographs; homepage headings; service descriptions; prices; lesson durations; training locations; contact information; working hours; instructor profiles; FAQ; reviews; promotions; social links; translations; legal documents. Preview before publishing important content changes.

## 22. PWA and mobile experience

Installable PWA: icon; manifest; standalone display; responsive navigation; mobile bottom navigation in authenticated dashboards; fast loading; touch-friendly booking controls; optional push notifications; offline access to cached non-sensitive public information. No offline booking confirmations — always verify with the server.

## 23. SEO and analytics

Server-rendered localized pages; localized metadata; Open Graph; sitemap; robots.txt; canonical URLs; hreflang; LocalBusiness structured data; Service structured data; optimized photographs; lazy loading; Core Web Vitals; accessible semantic HTML; configurable analytics integrations; booking funnel analytics; conversion tracking; campaign attribution. Respect privacy and consent.

## 24. Technical stack

Next.js, TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL, Supabase, Supabase Auth, Supabase Storage, next-intl, React Hook Form, Zod, Recharts, Lucide icons. Stable compatible versions, modular architecture, reusable components, no unnecessarily complex dependencies.

## 25. Database and security

Normalized relational database covering: users; roles; permissions; students; instructors; vehicles; services; training locations; availability schedules; availability exceptions; bookings; booking holds; payments; refunds; lesson packages; package purchases; skill assessments; mock examination results; vehicle maintenance; vehicle expenses; business expenses; instructor compensation; notifications; waiting lists; reviews; gift certificates; referral programs; loyalty transactions; promo codes; content translations; business settings; audit logs.

Security: RBAC; Row Level Security; server-side authorization; secure authentication; optional administrator MFA; rate limiting; server-side input validation; secure session handling; protected API routes; secure file uploads; audit logs; backup and restoration documentation; database-level booking conflict prevention. Never expose privileged credentials. Minimal personal data collection.

## 26. User roles

Owner (full access); Administrator; Receptionist; Instructor; Accountant; Student; Guest. Other roles only access their authorized modules and records.

## 27. Quality requirements

No decorative buttons without functionality. Every core feature connected to a working backend. Loading, skeleton, empty, error states; success confirmations; destructive action confirmations; keyboard navigation; responsive layouts; optimized performance.

Test: complete booking workflow; simultaneous booking requests; double booking prevention; payment states; cancellation; rescheduling; waiting list; vehicle reassignment; maintenance conflicts; role permissions; all three languages; mobile layouts; financial report accuracy.

## 28. Implementation strategy

- **Phase 1 — Core:** premium public website; three-language localization; initial three-vehicle fleet; vehicle cards; booking engine; availability calendar; administration dashboard; manual payment recording; persistent database.
- **Phase 2 — Business automation:** student portal; instructor portal; CRM; notifications; lesson packages; vehicle maintenance; financial management; payment provider adapters.
- **Phase 3 — Advanced:** mock examinations; skill tracking; waiting list; loyalty; referrals; gift certificates; QR check-in; PWA; advanced analytics.

Preserve the complete architecture across all phases. Finish and test the core booking system before optional features. Do not claim unfinished modules are complete.

Deliverables: working application; database migrations; seed data; README; environment variable template; local development, deployment, testing and integration setup documentation; list of completed and pending features.

## Execution instructions (from the owner)

1. Inspect the repository. 2. Save requirements in `PROJECT_SPEC.md`. 3. Create `CLAUDE.md`. 4. Create `TASKS.md`. 5. Initialize Next.js. 6. Install dependencies. 7. Database schema and migrations. 8. Premium automotive UI. 9. KA/EN/RU. 10. Three vehicles + functional booking. 11. Administration dashboard. 12. Remaining features. 13. Lint, type-check, test, build. 14. Fix errors. 15. Commit milestones. 16. Push and open a pull request. 17. Prepare for Vercel + Supabase deployment.

Update `TASKS.md` after every milestone. Ask the owner only when external credentials, business information, or sensitive permissions are genuinely required. Never commit secrets.
