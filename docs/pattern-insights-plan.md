# Pattern Insights Plan

## Goal

Turn confirmed check-ins into useful personal evidence without presenting self-reported associations as causal facts. The first useful answer is not a generic average; it is a plain-language statement that names the category, timing, direction, sample size, and underlying records.

## User questions to answer

1. Which logged categories are most consistently followed by feeling better or worse?
2. Does the reported effect change between right after and later?
3. How consistent is the pattern, and how much evidence supports it?
4. Which logs produced the result?
5. What should the person track next when evidence is still sparse?
6. Are recent outcomes changing compared with earlier in the selected period?

## Evidence rules

- Use only numeric, confirmed, non-excluded responses.
- Require at least five numeric responses before stating a category pattern.
- Call a direction “usually” only when at least 60% of responses point the same way and the average supports that direction.
- Treat outcomes as neutral when at least half are “about the same” and the average is near zero. Everything else is mixed.
- Label evidence as **Early** for 5–7 responses, **Building** for 8–14, and **Established** for 15 or more. These labels describe sample depth, not statistical confidence.
- Surface immediate-versus-later shifts only when both phases have five responses and their averages differ meaningfully.
- Surface change over time only when the recent and earlier halves each contain at least three numeric responses and their averages differ meaningfully.
- Use “was followed by” and “you reported,” never “caused” or “makes you.”
- Always expose counts, response coverage, timing, and source logs.

## Experience

### Outcomes overview

- Open Patterns on the 30-day Outcomes view because consequence evidence is the product's primary value; keep activity cadence one tap away.
- Keep range and timing controls together at the top.
- Automatically rank evidence-backed category insights under “What stands out.”
- Make each insight selectable so it opens the existing category drill-down.
- When no category qualifies, show the nearest category and the exact number of responses still needed.

### Category drill-down

- Lead with one direct evidence statement.
- Show evidence depth, response coverage, average, and better/same/worse distribution.
- Call out a meaningful right-after versus later shift.
- Show the most recent source logs with their individual outcome labels.

## Engineering shape

- Keep insight calculation in a pure deterministic module independent of React Native.
- Derive insights from the journal snapshot; do not persist generated prose or duplicate aggregates.
- Keep thresholds exported and tested so product decisions are explicit and changeable.
- Rank with effect magnitude and sample depth, while retaining mixed/neutral categories in drill-down.
- Generate a deterministic, relative-date development history large enough to exercise every insight state without adding production-only data paths.

## Deferred

- Causal inference, population comparisons, recommendations, correlations between arbitrary categories, and AI-written interpretations.
- Time-of-day, duration, dosage, and context analysis until those fields can be confirmed rather than guessed from free text.
- Statistical intervals until sample size and collection bias can be explained responsibly in the interface.
