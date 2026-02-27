# User Story: 06 - Extract Early-Stage Features Including Citation Signals

**As a** data scientist,
**I want** to extract a defined set of early-stage features from each cluster's growth trajectory and citation data using only the first N years of activity,
**so that** I have an interpretable, leakage-free feature set that captures early observable patterns for model training and scoring.

## Acceptance Criteria

*   Features are computed using **only the first `windowYears` years** of each cluster's activity (default: `EARLY_WINDOW_YEARS = 5`).
*   No data from outside the early-stage window is used in any feature calculation.
*   The following features are extracted for each cluster:
    *   **Early patent growth rate** — rate of patent volume increase during the early window
    *   **Growth volatility** — variance or coefficient of variation in annual patent counts during the early window
    *   **Initial cluster size** — total patents within the early window
    *   **Early citation intensity** — forward citations per patent within a fixed post-publication window
    *   **Citation-weighted impact per year** — annual sum of citation-weighted patent contributions
    *   **Citation dispersion** — distribution of citations across patents in the cluster (e.g., Gini or entropy)
*   `windowYears` is a named constant (`EARLY_WINDOW_YEARS`) and is applied consistently across all features.
*   Features are stored in a Parquet file with `clusterId` as the primary key.
*   Clusters with fewer than `windowYears` of history are excluded or flagged.

## Notes

*   Citation-weighted impact distinguishes clusters that grow in volume from those that generate technological influence.
*   Citation dispersion captures whether influence is concentrated in a few patents or spread across the cluster.
*   All features must be independently testable with unit tests confirming early-window enforcement.
*   The `windowYears` parameter must be documented in any report or visualisation that references feature values.
