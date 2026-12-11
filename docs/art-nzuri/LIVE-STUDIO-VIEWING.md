# Live Studio Viewing — operations

Production booking lives in Express + Postgres. The storefront wizard at `/live-studio-viewing` reads real availability. Pending requests hold the slot until an admin approves, rejects or cancels. They do not expire automatically.

The application does **not** assign or manage hosts. After approval, the salon coordinates who conducts the viewing outside the product.

## Environment

Optional. The API starts without them; Calendar approval then records `calendar_failed` and keeps the reservation. A confirmed booking that is rescheduled stays `confirmed` even if Calendar sync fails; the failure is stored on the booking and in history.

```
GOOGLE_CALENDAR_CLIENT_ID=
GOOGLE_CALENDAR_CLIENT_SECRET=
GOOGLE_CALENDAR_REDIRECT_URI=https://<api-host>/api/v1/viewings/google/callback
GOOGLE_CALENDAR_STATE_SECRET=
GOOGLE_CALENDAR_REFRESH_TOKEN=
GOOGLE_CALENDAR_ID=primary
VIEWING_ADMIN_EMAIL=
```

`GOOGLE_CALENDAR_REDIRECT_URI` must be the Express callback, not a frontend-only URL, unless the frontend reverse-proxies `/api/v1` to Express.

### Minimum Calendar / Meet setup

1. Google Cloud project with Calendar API enabled.
2. OAuth 2.0 Web client (`GOOGLE_CALENDAR_CLIENT_ID` / `SECRET`).
3. One salon Google account connected from admin → Studio viewings → Availability, **or** `GOOGLE_CALENDAR_REFRESH_TOKEN` for that account.
4. Do not create per-staff Calendar connections. Do not invent Meet URLs.

Email still uses `notification_outbox` and the mock adapter until a production mailer is selected. Reminders are rows with `scheduled_at` about two hours before a confirmed session. Process them with `POST /api/v1/admin/notifications/process` on a cron or worker — not an in-memory timer.

## Database

Migration: `backend/src/db/migrations/0022_live_studio_viewings.sql` (after 0021). No follow-on schema change was required to drop host assignment. Existing `viewing_resources` rows remain as mode calendars (weekly hours and exceptions) and unused leftover host rows. They are not staff records. Slot holds are enforced per viewing mode in the booking transaction.

Apply only with the project’s existing migrate command against the intended `MIGRATION_DATABASE_URL`.

## Admin setup before taking bookings

1. Open Studio viewings → Availability.
2. Save weekly hours for each mode you offer (curator video, artist studio video, in-person Gurugram).
3. Optionally add exceptions (holidays / blocked windows).
4. Optionally connect the salon Google Calendar.
5. Publish `VIEWING_ADMIN_EMAIL` or a real site contact email for admin notifications.

Until hours exist for a mode, that mode’s public calendar is empty. That is intentional.

Video modes request a Google Meet conference when Calendar succeeds. In-person events use Gurugram as the location and do not request Meet.
