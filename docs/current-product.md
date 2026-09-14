# Current Product

This is the implementation source of truth for the local-first Foresight app. The original product thesis and long-term gap remain in [brainstorming.md](brainstorming.md).

## Product promise

Foresight is a private consequence journal. It helps a person record an action or moment, return after its effects are clearer, and build personal evidence without implying causation.

The core loop is:

1. Capture a free-form log with optional categories.
2. Record an immediate feeling or schedule a delayed check-in.
3. Revisit due check-ins and keep the response editable.
4. Review activity and outcome patterns with direct access to source logs.

## Current product surface

- **Journal:** free-form create/edit/delete, event timestamps, categories, text search, category and check-in filters, timeline grouping, calendar browsing, and log/check-in metadata.
- **Check in:** quick or custom scheduling, due/upcoming queues, early answers, rescheduling, safe skips, recent response history, optional notes, and a control to exclude atypical responses from summaries.
- **Patterns:** calendar-aligned weekly and monthly comparisons, eight-week and six-month cadence charts, automatically ranked outcome insights, category drill-down, outcome-mix distributions, immediate-versus-later shifts, recent-versus-earlier changes, rated source logs, and conservative evidence thresholds.
- **Privacy and resilience:** device-local storage, versioned migrations, malformed-record isolation, recoverable unreadable storage, referential cleanup, destructive-action confirmation, and no account or network requirement.

## Product and engineering decisions

- Free-form text remains the source of truth. Categories and check-ins enrich a log but never block capture.
- Search, calendar grouping, and trend buckets are derived from records instead of persisted. A future repository can replace the local implementation without changing screen contracts.
- Weeks start on Monday and months use real local-calendar boundaries. This is easier to reason about than rolling “30-day months.”
- Activity is described as frequency. Outcome language reports associations only after five numeric responses and always links back to evidence.
- A direction is described only when at least 60% of numeric responses agree and the average supports it. Evidence-depth labels describe sample size rather than statistical confidence.
- One immediate check-in and one pending delayed check-in are allowed per log. A completed delayed check-in can be followed by another later check-in.
- AI, transcription, accounts, sync, operating-system notifications, and proactive interventions remain deferred. When added, AI should propose editable structure; deterministic code should continue to own storage, schedules, scores, and evidence thresholds.

## Next architecture boundary

The next infrastructure step should be a repository interface around journal reads and atomic mutations. That boundary can support encrypted sync, full-text indexing, notification scheduling, and background work later while preserving the current local-first behavior. Network or AI work should not be introduced until capture and voluntary follow-up retention are validated.
