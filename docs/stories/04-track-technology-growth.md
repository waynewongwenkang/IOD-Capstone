# User Story: 04 - Track Technology Growth Over Time

**As a** data scientist,
**I want** to compute annual patent counts for each technology cluster and construct time-series growth trajectories,
**so that** the growth history of each technology domain is captured as a structured dataset for downstream analysis.

## Acceptance Criteria

*   For each cluster, patent counts are aggregated by publication year to produce a yearly time series.
*   The growth series is output as a structured Parquet dataset with columns: `clusterId`, `year`, `count`.
*   Missing years within a cluster's active range are filled with zero counts to maintain a complete time index.
*   The output covers the full range of publication years present in the dataset.
*   Growth series are traceable back to the cluster assignments produced in Story 03.
*   No citation data is used in this phase; growth is measured by patent volume only.

## Notes

*   Growth trajectories constructed here are the primary input to Phase 2 labelling and feature extraction.
*   Storing counts by `clusterId` and `year` enables consistent joining with citation features added in Phase 2.
*   Phase 1 output is immutable; Phase 2 must not modify or re-derive it.
