# User Story: 08 - Score Emerging Technologies and Present Relative Likelihood Rankings

**As a** researcher or analyst,
**I want** the system to apply the trained model to recent or emerging technology clusters using only their early-stage data and display a ranked list of relative growth likelihood scores,
**so that** I can assess which emerging technologies show early signs consistent with sustained long-term growth relative to their peers.

## Acceptance Criteria

*   Only early-stage data (first `windowYears` years) is used for each emerging cluster — no future information is permitted.
*   The model from Story 07 is applied without retraining to produce a **relative growth likelihood score** (0–1) per cluster.
*   Clusters are ranked by score and presented in descending order.
*   Each score is accompanied by the key contributing features (citation intensity, growth rate, etc.) to support interpretability.
*   Results are presented in a minimal, insight-focused UI component (`Phase3ScoringSummary`).
*   A data completeness indicator is shown for each cluster (e.g., "based on 4 years of early data").
*   Scores are stored in a Parquet output file alongside `clusterId`, `clusterName`, and contributing feature values.
*   The UI clearly states scores represent **relative likelihood**, not absolute predictions or guarantees.

## Notes

*   Phase 3 is the final phase; it consumes Phase 2 model outputs and Phase 1 cluster data only.
*   No backward information flow from Phase 3 to Phase 1 or 2 is permitted.
*   Visualisations must include a short caption explaining what is shown and what is not claimed.
*   The processing cursor state changes to indicate active computation during scoring.
