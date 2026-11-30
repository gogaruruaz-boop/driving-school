# Integrations

Every external service is behind an adapter. Without credentials the app uses a safe fallback (mock
messaging, payment at the school) and keeps working. Secrets go only into environment variables on the
server (Vercel), never into the repository or the admin panel.

## Payments

**Status: adapters written, not yet verified against the banks.** The official API documentation of the
Bank of Georgia and TBC could not be reached from the development environment, so endpoints and field
names follow their publicly described APIs and are marked `VERIFY` in
`src/server/payments/providers.ts`. Verify them with the bank before accepting real payments.

### How a payment is processed

1. Checkout creates a `payments` row (`pending`) and the booking stays a **hold** that blocks the time slot
   (`booking.onlinePaymentHoldMinutes`).
2. The customer is redirected to the bank. The return page and the provider callback **never trust the
   redirect or the callback body**: the status is always re-fetched from the provider API
   (`reconcilePayment`) and applied idempotently (`applyPaymentStatus`).
3. A paid hold becomes a confirmed (or pending, if manual confirmation is on) booking. If the hold expired
   and the time was taken meanwhile, the booking is flagged *Needs attention* for staff — never silently
   moved.
4. The `frequent` scheduled job reconciles payments still pending after 2 minutes and expires them after
   3 hours.

### Modes

| `PAYMENTS_MODE` | Behaviour |
| --- | --- |
| `test` (default) | Bank adapters are not used. With `TEST_PAYMENT_PROVIDER_ENABLED=true` (development) an internal test checkout page simulates the bank; these payments are flagged `is_test`, labelled *Test* everywhere and excluded from revenue. In production set it to `false`: online payment is then unavailable and customers pay at the school. |
| `live` | Uses Bank of Georgia if configured (or TBC if preferred in *Settings → Payments* and configured). |

To try a bank's **sandbox**, use a separate staging deployment and database with `PAYMENTS_MODE=live`,
the sandbox credentials and the sandbox API base URLs (`BOG_API_BASE`, `BOG_AUTH_URL`, `TBC_API_BASE`).

### Bank of Georgia (Payments API)

| Variable | Notes |
| --- | --- |
| `BOG_CLIENT_ID`, `BOG_CLIENT_SECRET` | OAuth2 client credentials issued by the bank |
| `BOG_CALLBACK_PUBLIC_KEY` | Public key for the `Callback-Signature` header (PEM or base64 body) |
| `BOG_API_BASE`, `BOG_AUTH_URL` | Optional overrides (sandbox) |

- Callback URL to register with the bank: `https://<your-domain>/api/payments/webhooks/bog`
- Order creation: `POST {BOG_API_BASE}/payments/v1/ecommerce/orders` (amount in GEL, `external_order_id` =
  our payment reference, success / fail redirect URLs, `Idempotency-Key` = payment id).
- Status: `GET /payments/v1/receipt/{order_id}`; refunds: `POST /payments/v1/payment/refund/{order_id}`.
- Each callback is stored once in `payment_webhook_events` with the result of the signature check.

### TBC Bank (TPay)

| Variable | Notes |
| --- | --- |
| `TBC_API_KEY` | `apikey` header |
| `TBC_CLIENT_ID`, `TBC_CLIENT_SECRET` | For the access token (`/v1/tpay/access-token`) |
| `TBC_API_BASE` | Optional override (sandbox) |

- Callback URL: `https://<your-domain>/api/payments/webhooks/tbc` (callbacks are not signed; the status is
  always re-fetched with `GET /v1/tpay/payments/{payId}`).
- Refunds: `POST /v1/tpay/payments/{payId}/cancel`.

### Refunds

Staff refund from the booking page. Online payments are refunded through the provider; cash / card
terminal / transfer refunds are only recorded. A refund does **not** change package lesson balances or
gift-certificate balances automatically — adjust those by hand if needed (known gap, see TASKS.md).

## SMS

`SMS_PROVIDER`:

| Value | Behaviour |
| --- | --- |
| `mock` (default) | Logs messages; nothing is sent |
| `smsoffice` | SMSOffice.ge v2 GET API (`key`, `destination`, `sender`, `content`). **Verify parameter names with the provider** before enabling. Needs `SMS_API_KEY`, `SMS_SENDER` (registered sender name); `SMS_API_URL` optional |
| `http` | Generic gateway: `POST SMS_API_URL` with JSON `{ "to": "+9955…", "text": "…", "sender": "…" }` and `Authorization: Bearer SMS_API_KEY`. Use a small relay for providers with a different format |

Phone numbers are stored in E.164 (`+995…`). SMS is sent only to customers who allowed it (consent is
recorded at booking and editable in the student profile).

## E-mail

`EMAIL_PROVIDER=resend` with `RESEND_API_KEY` and `EMAIL_FROM` (a verified sender domain). Messages are
sent as plain text plus a simple HTML version. Staff alerts can also go to *Settings → Notifications →
Staff notification e-mail*.

Supabase Auth sends its own e-mails (confirmation, password reset) through the SMTP configured in Supabase.

## WhatsApp (Business Cloud API)

`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`. Business-initiated messages outside the 24-hour
customer service window require **approved message templates** in Meta Business Manager; plain text
works only inside that window. Treat WhatsApp as an optional extra channel.

## Telegram

`TELEGRAM_BOT_TOKEN` (from @BotFather). Messages go to `students.telegram_chat_id`.
**Pending:** there is no linking flow yet (a bot `/start <code>` handler that stores the chat id), so
Telegram delivery only works for chat ids entered directly in the database.

## Web push

Generate keys with `npx web-push generate-vapid-keys` and set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. The service worker displays pushes and the sender is implemented.
**Pending:** the opt-in button that creates the browser subscription is not built yet.

## Message templates

*Notifications → Templates* holds every message in Georgian, English and Russian per channel, with the
available `{{variables}}` listed. A template can be deactivated; the built-in default is used when a
custom one is missing. Reminders are de-duplicated per lesson time, so a rescheduled lesson gets a new
reminder and a repeated job run sends nothing twice.

## Analytics

- Built-in, cookie-free first-party events (booking funnel, UTM attribution) — on by default.
- Google Analytics 4 (`G-…`) and Meta Pixel IDs in *Settings → Analytics*; both load **only after the
  visitor accepts analytics cookies** in the consent banner.

## Calendar feeds

*Calendar → Calendar subscriptions* creates revocable read-only iCal links (all lessons, or per car,
instructor or location) for Google / Apple / Outlook calendars. Feeds never contain student names.
Students get a per-booking `.ics` file and a Google Calendar link on the confirmation page.
