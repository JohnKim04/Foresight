# Foresight

Foresight is a consequence journal for iOS and Android. It connects free-form logs with immediate or delayed reflections, then shows source-backed patterns over time.

## Local development quickstart

Install dependencies, then start Expo:

```sh
npm install
npm start
```

Open the app in Expo Go by scanning the terminal QR code, or launch a simulator directly:

```sh
npm run ios
npm run android
```

In local development or the isolated `Foresight QA` build, open `Check in` and tap `Add history` under `Development data` to add an idempotent 90-day fixture set. It includes more than 80 logs with immediate and later outcomes across all default categories, plus overdue, upcoming, answered, skipped, unsure, and analysis-excluded states. Use `Remove` in the same card to delete only the fixtures. Existing data is preserved, and the control is omitted from production bundles.

No account, backend, environment variables, or notification permission is required for local development. Journal data is kept in the device or simulator's local app storage.

## Check-in flow

1. Create and save a log, optionally assigning one or more categories.
2. From the saved log, choose `Check in now` to record an overall response from “Much worse” to “Much better,” or select `Not sure`.
3. Choose `Check in later` to schedule a follow-up for later today, tomorrow morning/evening, or a custom date and time.
4. Open the `Check in` tab to answer due or overdue reflections, reschedule them, or skip them. These are in-app prompts only; the app does not schedule operating-system notifications yet.
5. In `Trends`, choose `Outcomes`, select a category, a 30- or 90-day range, and `Right after` or `Later`. Foresight shows counts immediately and writes a neutral summary only after five numeric responses. Tap a source log to review its context.

## Find and review logs

- Search log text and category names together.
- Combine category and check-in-state filters.
- Switch between a day-grouped timeline and month calendar.
- Review calendar-aligned weekly/monthly activity, select a category, and open its source logs.
- Delete a log from its detail screen; attached check-ins are removed with it after confirmation.

## Verify

```sh
npm run verify
```

This runs all local gates in order:

- `npm run check` — TypeScript validation
- `npm test` — storage, navigation, check-in queue, and outcome-trend tests
- `npm run doctor` — Expo configuration validation
- `npm run bundle` — iOS and Android JavaScript bundle generation

## Build for release

The Expo configuration includes separate application identities for testing and production. `Foresight QA` uses `com.foresight.journal.testing`, keeps its local data separate, and exposes the removable sample-history controls. Create and submit its standalone iOS build with:

```sh
npx eas-cli build --platform ios --profile testing --auto-submit
```

Production uses `com.foresight.journal` and omits all test-data controls. After connecting the project to an Expo account and configuring store credentials, create production builds with:

```sh
npx eas-cli build --platform all --profile production
```

## Planning

[docs/current-product.md](docs/current-product.md) is the current product and implementation source of truth. [docs/brainstorming.md](docs/brainstorming.md) preserves the original concept and long-term product gap. [docs/mvp-plan.md](docs/mvp-plan.md) remains as the historical logging-foundation plan. Linear is updated only when explicitly requested.
