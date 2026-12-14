# TASKS — implementation checklist

## Free client acquisition — 14 December 2026
- [x] Staff are alerted about every website booking (`booking_new`: checkout, online payment and waitlist paths), in-app and — once connected — in the owner's Telegram chat (admin → Notifications; start-code + `getUpdates`, no webhook). The settings form cannot overwrite the linked chat. Unit + integration tests; local Playwright booking flow verified to enqueue the alert.
- [x] Booking detail: one-tap WhatsApp to the customer and a neutral Google review request (shown after the lesson, only when the review URL is set), in the customer's language. Desktop/390 px checked.
- [ ] Owner: create the bot (@BotFather), add `TELEGRAM_BOT_TOKEN` in Vercel, redeploy and connect. Real delivery not yet verified (needs the token).
- [x] Free-marketing plan with ready Georgian texts and UTM links: `docs/FREE_MARKETING.md` (facts taken from the live site).

## Local SEO follow-up — 11 December 2026
- [x] PR #14 released as `00efb4e`; 139 unit/integration + 29 Playwright tests passed. Production migration 19 applied, 15 sitemap URLs and 54 safe public HTTP checks passed. Search Console now confirms both service pages indexed; the new guide's indexing request was accepted. Owner's existing Google review URL preserved and verified against the same school profile. Corrected the remaining shared HowItWorks step: WhatsApp or phone, without promising a prepared Instagram message.
- [x] Owner-authorized content and SEO follow-up: service H1/details, 1–4 city copy, confirmed-fact About page, one Poti route guide linked in sitemap/home/footer, visible breadcrumbs/schema and exact public noindex-form crawl exceptions. Guarded migration 19 mirrors seed and preserves owner edits. Lint/types/i18n/build, 139 unit/integration tests and responsive preview at 320/390/1440 px verified. Release is gated on the complete CI suite.
- [x] Google read/write review links use the verified school profile and official owner-provided review dialog URL. Consent-based contact analytics has an aggregate 30-day admin marketing report; migration-preservation/report integration and public guide E2E tests pass. Existing contacts E2E selector updated for the renamed read-reviews button.
- [ ] Owner photos/approved biographies, genuine pupil reviews and real local partnerships remain ongoing. No photos fabricated, messages sent, external directory accounts created or advertising purchased. Ready-to-use review/profile drafts and monitoring instructions: `docs/LOCAL_SEO.md`.

Legend: `[x]` done & verified (tests and/or browser check) · `[~]` implemented with a known gap (see note) ·
`[ ]` pending. Last updated: 2026-12-14.

## Milestone 0 — Project setup
- [x] Inspect repository (empty skeleton: README + .gitignore)
- [x] PROJECT_SPEC.md, CLAUDE.md, TASKS.md
- [x] Next.js 16 + TypeScript (strict) + Tailwind 4 + next-intl scaffold
- [x] Lint / typecheck / i18n / test / build scripts
- [x] Environment template (`.env.example`, every variable documented)

## Milestone 1 — Database & core libraries
- [x] SQL migrations: schema, exclusion constraints, triggers, RLS on every table, Supabase-compatible roles
- [x] Migration runner, idempotent demo seed (3 cars, services, prices, locations, schedules, staff), reset
- [x] Demo accounts only for local databases; `create-owner` script for production
- [x] DB client (pooler-safe), time (Asia/Tbilisi), money (tetri), I18nText helpers
- [~] Auth adapters: local (scrypt + DB sessions) verified end to end; Supabase adapter implemented but
      **not yet tested against a live Supabase project** (no project credentials in the build environment)
- [x] RBAC permissions + guards on every action/route, TOTP two-step verification for staff
- [x] Rate limiting, audit log

## Milestone 2 — Booking engine (Phase 1 core)
- [x] Availability engine (car, instructor, location capacity, buffers, lead time, advance limit, exceptions)
- [x] Automatic car / instructor allocation (balanced / priority / continuity)
- [x] Checkout holds + expiry sharing the DB exclusion constraints
- [x] Confirm, cancel, reschedule (policy rules), booking reference, secure manage link
- [x] Earliest available slot, alternative suggestions, ICS + Google Calendar link
- [x] Multi-lesson and weekly recurring booking, repeat previous booking
- [x] Integration tests: concurrency, double booking, cancellation, rescheduling, maintenance

## Milestone 3 — Public website (Phase 1 core)
- [x] Design tokens, typography (Noto Sans + Noto Sans Georgian), UI components
- [x] Header, language switcher (keeps page, remembers choice), footer, demo banner, consent banner
- [x] Home page, sticky mobile booking button
- [x] Cars list with filters and live next-free time, car detail with booking calendar
- [x] Stage 1, Stage 2, mock exam, pricing, packages, instructors, about, FAQ, contacts
- [x] Booking wizard, confirmation page (QR, ICS), booking management page
- [x] Gift certificates page (purchase in test mode, balance check), campaign landing pages
- [x] Legal pages (seeded as clearly marked *templates* — need legal review)
- [x] SEO: metadata, hreflang, canonical, sitemap, robots, JSON-LD
- [x] Layout verified without horizontal scrolling down to 320 px in ka/en/ru

## Launch for Drive School Poti (owner data, December 2026)
- [x] Home booking panel: gearbox and ground/city choices together; WhatsApp and guest calendar available immediately
- [x] Owner's data: phone / WhatsApp, Instagram, address in Poti, current prices (ground 45 ₾/hour, city 40 ₾/route,
      4 routes 160 ₾), Škoda Octavia 2009 and Volkswagen Jetta 2015, city meeting point at the MIA Service Agency
      (address from sa.gov.ge) — migration `20261210000000_poti_launch.sql`
- [x] Public site in Georgian only (`siteLocales`); /en and /ru links redirect; staff areas keep ka/en/ru
- [x] One floating WhatsApp button; Instagram remains in the footer and on the contacts page
- [x] Demo mode off, online test payment off (on-site payment only), theory and mock exams switched off
- [x] Placeholder instructor profiles hidden from public pages (still used by the booking engine until real
      instructors are added)
- [x] Car photos supplied by the owner (Jetta, Octavia; cut-outs in `public/cars`, used until photos are
      uploaded in the admin panel)
- [x] No online payment, ever (owner decision): lessons are paid in cash or by bank transfer after the lesson;
      `payments.online` defaults to off; copy in booking, chooser, prices, FAQ and terms —
      migration `20261212000000_cash_payment_one_jetta.sql`
- [x] Fleet: one Volkswagen Jetta (automatic) and the Škoda Octavia (manual); the second Jetta (#003) is
      retired (inactive, kept for history); with one car per gearbox the booking form shows that car directly
- [x] Instructors are assigned by the school: `site.showInstructors` (off by default, toggle in admin settings)
      hides the instructor choice in booking, the instructors page (404), and instructor names on the vehicle,
      about, booking-management and student-portal pages; the booking action ignores a requested instructor
- [x] Training ground at 195 Guria St; open every day 08:00–20:00 (site, booking engine, structured data);
      a city route is booked as 30 minutes internally for now (public copy does not promise a duration) —
      migration `20261211000000_hours_and_routes.sql`
- [x] Google Business Profile verified; the contact address, the training-ground "open map" link and JSON-LD
      `hasMap` open the profile (migration `20261215000000_google_business_profile.sql`); the contacts page has
      "Open in Google Maps" and, once set in admin settings, "Leave a Google review" and a click-to-load map
      (`contact.googleReviewUrl`, `contact.mapEmbedUrl` — only Google Maps embed URLs are accepted)
- [ ] Owner to provide the Google review link and the "Embed a map" code; Facebook page (none yet)
- [ ] Real instructor profiles (with consent)

## Local search — 2026-12-10
- [x] Google Search Console: domain property verified through a TXT record in Vercel DNS (owner submits the sitemap)
- [x] Page titles and descriptions name the city and "driving school" (ავტოსკოლა ფოთში) in all three catalogs;
      a visible footer line and structured alternate names retain "Avtoskola Poti". The home title uses the concise brand name.
- [x] Shared square 1200 × 1200 link-preview (`public/og-image-poti.png`) keeps the full logo readable without small body copy;
      structured data carries the logo. The former 1200 × 630 export is retained as an archive.
- [x] One business name everywhere: Drive School Poti (owner decision); structured data adds `alternateName`
      "Avtoskola Poti"
- [x] Copy uses the words people search with (research of Georgian forums, auto.ge, Facebook groups): "პრაქტიკა",
      "მართვის მოწმობა (პრავა)", "ავტომატიკა / მექანიკა". Home, ground and city titles say "მართვის პრაქტიკა";
      the home page has a short "მართვის პრაქტიკა ფოთში" section with a Latin-letter Georgian paragraph
- [x] Three FAQs answering common search questions (automatic gearbox, where lessons happen, price of practice);
      migration `20261216000000_search_faqs.sql`. The canonical cost answers are updated by `20261218000000_city_route_price.sql`
      to 45 ₾/hour, 40 ₾/route and 160 ₾ for four routes. Keep CMS cost answers aligned with future catalogue changes.
- [x] Technical pass (Lighthouse, mobile): only the Latin subset of Noto Sans is preloaded (Cyrillic and Latin
      Extended still load on demand in staff areas), the contacts list is valid `dl` markup, the `*.vercel.app` copies send
      `X-Robots-Tag: noindex` once the site has its own domain, and structured data carries the city
      (`contact.city`, migration `20261217000000_contact_city.sql`) as `addressLocality` and `areaServed`.
      Local run: performance 97, accessibility 100 (live before: 92 / 93)
- [ ] Google review link and map embed code from the owner (admin settings → contacts)

## City route prices and combined requests — 2026-12-11
- [x] Add guarded catalogue migration `20261218000000_city_route_price.sql`, after the published 16–17 December migrations: city 50 → 40 ₾, the four-route offer 200 → 160 ₾; preserve the 45 ₾/hour ground rate, other configured prices and historical booking/payment/purchase amounts.
- [x] Mirror both prices, all three package descriptions and the actual public cost FAQ in seed data; target only canonical old FAQ answers per locale, preserving owner edits and unrelated FAQs. Historical migrations and unrelated numeric fixtures stay unchanged.
- [x] Keep service-page vehicle prices, billing units, booking links, sticky CTA and cached next-available time in the selected service context; preserve the general fleet catalogue.
- [x] Targeted pricing unit tests pass (10); targeted lint passes for changed code/test files.
- [~] Add actual-SQL integration coverage for idempotence, preserved custom prices/financial history and new 40/160 quotes, plus browser checks for the hero/chooser and service-card context. Isolated database/browser CI is pending.
- [~] Independent ground/city selection, city counts 1–4 from the catalogue unit price, separate combined amounts and prepared WhatsApp coordination; combined selection hides the single-lesson calendar link. Browser coverage includes 40/80/120/160, combined 85/125/165/205, preserving selections and 320/390 px price bounds; isolated browser CI is pending.
- [x] Add the shared metadata site name and concise home titles/descriptions in all three catalogues; preserve other Avtoskola Poti metadata.

## Public audit corrections — 2026-12-11
- [x] Fresh SEO audit: 14 sitemap pages return 200 with unique titles/descriptions, one H1 and matching canonicals. Search Console confirms the homepage indexed, sitemap Success/14 URLs (10 December); service pages are not yet indexed. Google Maps has 3 reviews/5.0 with owner replies and working website/booking links. PageSpeed lab mobile and desktop: 100 performance/accessibility/best practices/SEO; no field CWV yet. Evidence saved under workspace outputs/seo-audit-current.
- [x] Owner's hero refinements: replace Galio's negative tracking with +0.012em and small word spacing; simplify tiny road zigzags, reduce stroke 44→24 and markings 5→3, use flat ends/bevel joins. Release/responsive validation is tracked in the follow-up PR.
- [x] Main release PR #11: production 362c233, Vercel READY; 135 unit/integration and 27 browser tests passed, plus live 40/160 prices, combined 205 quote, typography, both cars, responsive bounds and HTTP/SEO checks. Final log inspection found a missing-file render path that still formatted an invalid locale despite metadata/layout guards; add early public-layout/home-render rejection as a separate follow-up.
- [x] Follow-up rejects invalid locales before public-layout/home rendering, with a regression asserting no translation work happens. Local 102 unit tests and TypeScript pass; final CI/production log check is the release gate.
- [x] Reject invalid locale metadata before translation/locale lookup; use valid LocalBusiness and connected WebSite identities.
- [x] Add the stable PNG 96 favicon, shared og:site_name and clean brand preview; Google recrawl controls search-result timing.
- [x] Remove CSS/SVG gradients, image fades and vehicle image backdrops that differ from the surrounding surface.
- [x] Honour disabled gift certificates and the public review-visibility setting; add noindex to the booking lookup form.
- [x] Accept typed chooser/contact analytics only with consent; record only contact channel/placement and redact guest-link tokens.
- [x] Prevent preview builds from migrating or seeding the shared production database; verify the guard without any database connection.
- [x] Local lint, typecheck, 101 unit tests, all three message catalogues and production build pass. Isolated SQL/E2E and production release are pending; this checkpoint is a local commit, not a deployment.
- [x] Owner approved release of the selected white/graphite/cobalt palette, 123 Galio for the main headline and FiraGO for body/controls. Original Galio file and source/author/free-commercial catalogue permission are recorded under src/fonts/galio; public fonts are local and the mobile-menu portal receives the same variables. Staff typography is preserved.
- [x] Replace the cream public background with white, cool grey sections and matching PWA background/theme. Local lint, typecheck, 101 unit tests, 2269 translation keys and production build pass; full SQL/E2E and publication are the release gate.
- [x] Owner requested a different green: shared WhatsApp button tokens now use #148447 with white labels and #106b3b hover/text links; palette proposals are separate mockups. This visual follow-up is not deployed.
- [x] Parse the changed CSS and verify text contrast: white/button 4.75:1, white/hover 6.59:1, text link/current background 6.17:1. Hero, chooser and floating contact share the updated class. No new behaviour or database changes in this follow-up.
- [x] Owner requested slightly softer buttons: shared public button radius is 8 px for standard actions, hero, WhatsApp and grouped choices. The circular floating WhatsApp stays circular; staff controls retain their original styling. Palette/font changes remain previews pending implementation, and this follow-up is local.
- [x] Targeted ESLint, TypeScript and CSS parsing pass for the radius change. Colour/shape source notes and the recommendation mockup are saved in the workspace `outputs/color-research`.

## Site SEO and mobile pricing — 2026-12-09
- [x] Use one public URL resolver for canonical/hreflang, Open Graph, metadataBase, JSON-LD and server links;
      preserve Render/Vercel discovery and local development, with a production deployment URL fallback.
- [x] Add six URL regression tests, including production metadata, JSON-LD and robots consistency when
      `NEXT_PUBLIC_SITE_URL` is not configured. All 55 unit tests pass.
- [x] Individual prices use mobile cards below `md`, keeping service, price, billing unit and transmission visible
      without the desktop table's horizontal scroll. Desktop table retained.
- [x] Add a mobile price-visibility regression for 320/390/430 px and collect a 390 px pricing screenshot in CI
      artifacts, including successful runs.
- [x] Local lint, TypeScript and translation checks pass (2,241 keys per catalogue, no missing keys).
- [x] Full Linux CI for PR #2 passed: 55 unit + 33 integration tests, production build without a database,
      and 22 Playwright tests passed / 0 skipped. CI uses its own PostgreSQL service and temporary data.
- [x] Local Windows production build passes after the filesystem permissions reset. Local integration/E2E
      tests still need a separate PostgreSQL test database; full verification uses the isolated PostgreSQL in CI.

## Public UI / UX simplification — 2026-12-09
- [x] Prices in the hero, two lesson cards with meeting points, a single booking panel, compact process / fleet /
      FAQ / contacts, and reviews only when real published reviews exist. No new photos or placeholder photo blocks.
- [x] Remove student account links and registration prompts from public navigation, login and guest management;
      preserve existing accounts, server authorization and staff access via the footer.
- [x] Four public navigation links, one WhatsApp shortcut, guest calendar with chosen service/gearbox prefilled;
      route bundles prepare a WhatsApp request and explain that the calendar books one lesson.
- [x] Review translated copy and the content-only migration; full CI passes (88 unit/integration tests and 22
      Playwright scenarios). Review desktop and mobile layout, including 320/390/430 px bounds; manually verify
      the prepared route price and preselected guest calendar without creating a live booking.
- [x] Correct anchor spacing for the existing sticky-header scroll padding; make CI screenshot capture wait for
      the existing lazy-loaded car images.
- [x] Compact the first-visit cookie panel with two equally sized 44 px choices, keeping optional analytics off
      until explicit consent and respecting the mobile sticky booking bar.

## Mobile visual redesign — 2026-12-09
- [x] Replace public typography with local FiraGO 400/500 (original licensed files); retain staff/account fonts.
- [x] Combine the hero and chooser, use one price band and one main WhatsApp action, remove repeated CTA / process
      cards, and show lesson details / existing cars as rows. Use a monochrome public palette and text-based header.
- [x] Local build, unit and translation checks pass; isolated CI passes 88 unit/integration + 22 browser scenarios.
      Review the 390 px preview with real data; retain the complete CMS title using a smaller second line, and pass
      the public font into the mobile menu portal. Capture a first-screen image for owner review.
- [x] Owner requested continued implementation. Release is tracked in PR #3 to the configured production branch;
      final mobile/desktop screenshots and 320/390/430 px layout checks pass. No new photos or database changes.

## Road graphics — owner-approved direction, 2026-12-09
- [x] Research Reddit and typography/design forums; apply a single road motif, consistent hierarchy and restrained controls.
- [x] Replace public FiraGO with Noto Sans Georgian + Manrope; keep the menu portal consistent and staff styling scoped.
- [x] Build the approved milk/ink/blue hero with an abstract road, actual price rows and immediate WhatsApp/calendar links.
- [x] Move optional lesson choices below the hero; preserve guest booking, current prices and prepared WhatsApp messages.
- [x] Keep hero text editable through CMS; add a content-only migration and mirror all three languages in seed/catalogs.
- [x] Verify 320/390/430 px, focus states and text contrast; full CI passed (88 unit/integration + 22 Playwright).
      Vercel preview and mobile/desktop images reviewed. Release is tracked in PR #4 to the configured production branch.

## WhatsApp and supporting text — 2026-12-10
- [x] Use one green WhatsApp button style for the hero, lesson chooser and floating contact; tint plain WhatsApp links dark green.
- [x] Increase the hero location caption to 14 px / 600 in ink, strengthen supporting text and use 13 px for small public labels.
- [x] Local lint/typecheck, 55 unit tests and build pass. Green-button text contrast is 7.26:1; plain green links 6.19:1.
      Mobile/CI/preview and release verification are tracked in PR #5. No content/database changes.

## Poti roadscape — 2026-12-10
- [x] Draw an original hero contour based on the official Poti B/BE route 1 (2026 annex, p20); record source and decorative limitations.
- [x] Add low-opacity abstract road markings behind public content and a small source-based Poti Lighthouse vector in the footer.
- [x] Keep decorative SVGs non-interactive/hidden from assistive technology; scope stacking to site-page, preserving the portaled menu.
- [x] Local lint/typecheck, 55 unit tests and build pass. Mobile/desktop, full CI and release verification are tracked in PR #6.
      No database or business-copy changes.

## Public brandmark and red lighthouse — 2026-12-10 (D direction rejected; historical record)
- [x] Change the lighthouse bands to red through a dedicated token, retaining the blue road motif and green WhatsApp.
- [x] Draw a compact D/road-turn mark with a red terminal; add the public two-line settings-based wordmark and matching browser/PWA icons.
- [x] Export transparent SVG/PNG mark and outlined logo lockups, including a white-lettering version and Manrope license.
- [x] Refresh service-worker icon caches and precache the new mark; add an offline-asset browser regression and bound uploaded public logos.
- [x] Local lint/typecheck, 55 unit tests and build pass. Responsive/role checks, full CI and release are tracked in PR #7.
      Uploaded owner logos still take priority; no database or booking changes.

## Selected POTI road wordmark — 2026-12-10
- [x] Owner selected direction 01: POTI lettering with a blue road inside O. Finalize transparent paths-based SVG and PNG.
- [x] Use the full POTI / DRIVE SCHOOL lockup in both header and footer following owner feedback; preserve the selected artwork, uploaded-logo priority, width guards and accessible business name. The compact wordmark remains an optional export.
- [x] Keep the red lighthouse, road graphics and green WhatsApp. Archive the rejected D files under public/brand.
- [x] Refresh service-worker caches to v3-poti-road and preserve offline availability of the active wordmark and PWA icon.
- [x] Local lint/typecheck, 55 unit tests and build pass. Full CI, responsive review and release tracked in PR #8.
      No database or booking changes.

## Custom domain — 2026-12-09
- [x] Add a matching root `favicon.ico` for conventional browser requests, preserving the selected O/road artwork.
      Local and isolated CI/release checks are tracked in the favicon follow-up PR.
- [x] Connect `driveschoolpoti.ge` to Production and configure `www.driveschoolpoti.ge` as a 308 redirect to apex.
- [x] Enable Vercel DNS; both domains have valid configuration and HTTPS certificates. Registrar remains Domenebi.ge.
- [x] Set `NEXT_PUBLIC_SITE_URL=https://driveschoolpoti.ge` for Production and redeploy the existing production
      commit `a3d51694` successfully (`dpl_7qYC84hmG53Hn3NnXdLBCorJAnbn`).
- [x] Verify HTTPS, home/pricing HTTP 200, canonical/JSON-LD, robots/sitemap, www path/query preservation,
      and the admin-to-login redirect using the authoritative Vercel DNS address with normal TLS validation.
- [x] Public resolver 1.1.1.1 has the new records; after the initial parking cache expired, Chrome loads the custom
      domain with the application and a valid HTTPS connection.

## Milestone 4 — Administration (Phase 1 core)
- [x] Admin shell + navigation filtered by permission, mobile bottom bar
- [x] Dashboard KPIs from real data with date range (empty states when there is no data)
- [x] Master calendar (day/week/month, grouping, drag to move, block time, iCal feeds)
- [x] Bookings list/detail, staff booking (phone/walk-in), cancel, reschedule, reassign with notification
- [x] Manual payments and refunds
- [x] Fleet, services/prices/durations, locations, working hours, exceptions
- [x] Business settings (booking rules, allocation strategy, brand, payments, loyalty, notifications)

## Phase 2 — Business automation
- [x] Student portal (lessons, progress, payments/receipts, packages, rewards, notifications, profile, privacy)
- [x] Instructor portal (today, schedule, own students, attendance, feedback, mock exams, time off, own hours, car issues, QR scan)
- [x] CRM (notes, tags, duplicates/merge, export, anonymisation, deletion-request notice)
- [~] Notifications: outbox, templates (3 languages), reminders, review requests, staff alerts done;
      SMSOffice parameter names to verify with the provider; **Telegram chat linking and the web-push
      opt-in button are not built** (senders exist)
- [x] Lesson packages (sale online/office, balance, expiry)
- [x] Vehicle maintenance, fleet reminders, condition reports
- [x] Finance & expenses, reports, instructor compensation, CSV export
- [~] Payment adapters (BOG, TBC): written and wired (callbacks, reconciliation, refunds) but **not verified
      against the banks' official documentation/sandboxes**; stay in test mode until verified
- [ ] Refunds do not yet adjust package lesson balances or gift-certificate balances automatically

## Phase 3 — Advanced
- [x] Mock examinations (criteria, severity counts, outcome, recommendations)
- [x] Skill tracking / learning record
- [x] Waiting list (single-customer offers with expiry)
- [x] Loyalty, referrals, gift certificates, promo codes, automatic discounts, campaigns
- [x] QR check-in (staff-only, no personal data in the code)
- [x] PWA (manifest, icons, service worker for public pages, offline page)
- [x] Analytics (first-party funnel, UTM attribution, consent-gated GA4/Meta Pixel)
- [x] CMS with draft and preview

## Scheduled jobs & deployment
- [x] `/api/cron/frequent` and `/api/cron/daily` (bearer-protected, idempotent)
- [x] `vercel.json` (daily job; frequent job documented for Vercel Pro / Supabase pg_cron / external scheduler)
- [x] Deployment, integration, operations and testing documentation (`docs/`)
- [~] GitHub Actions CI workflow added; not yet confirmed running on GitHub

## Quality
- [x] Unit tests
- [x] Integration tests against real PostgreSQL (71 tests in total)
- [x] E2E tests: booking in 3 languages, all roles, language switching, phone layouts (17 tests)
- [x] Production build passes; full role/page crawl with no server errors or missing translations
- [x] README and docs

## Needs the owner (cannot be done without real information or credentials)
- [ ] Remaining business details: car photos, instructor profiles (with consent), real route duration
- [ ] Legal texts reviewed by a lawyer (terms, privacy, cancellation policy) — the public "template" banner was removed at the owner's request; the documents stay flagged `is_template` in the database
- [ ] Supabase project, Vercel project and domain
- [ ] Bank merchant agreements and API credentials (BOG and/or TBC); SMS and e-mail provider accounts
