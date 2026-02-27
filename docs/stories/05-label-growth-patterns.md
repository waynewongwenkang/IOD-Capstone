# User Story: 05 - Label Technology Clusters by Growth Pattern

**As a** data scientist,
**I want** to analyse historical growth trajectories and assign each cluster a growth pattern label based on the empirical distribution of observed trajectories,
**so that** I can distinguish clusters that exhibited sustained long-term growth from those that showed only short-lived activity.

## Acceptance Criteria

*   Each cluster is assigned a growth label: `LONG_TERM` (sustained growth) or `SHORT_LIVED` (transient trend).
*   Labels are derived from the **empirical distribution** of cluster growth trajectories — no arbitrary fixed thresholds are used.
*   The labelling logic is documented and traceable to the growth series produced in Story 04.
*   Labels are stored alongside cluster identifiers in a Parquet output file.
*   Labels are computed from the full historical record; they are not used in early-stage feature windows (no leakage).
*   The distribution of labels (counts per class) is reported to verify balance.

## Notes

*   The data-driven labelling approach ensures labels reflect the actual distribution of technology growth patterns in the dataset.
*   Labels are the target variable for the interpretable model trained in Story 07 — they must be computed before feature extraction.
*   No future information may be introduced into early-stage features derived from these labels.
