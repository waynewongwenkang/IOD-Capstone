# Phase 2 — Drivers of Sustained Growth

> ⚠️  **Work in progress.** The notebook has not yet been completed.
> Once `phase2_growth_drivers.ipynb` is finished, drop the output Parquet files and update:
> - `data/outputs/phase2/README.md` (actual column names and types)
> - `types/index.ts` (Phase 2 section marked as placeholder)
> - `data/outputs/phase2/` README schemas

## Purpose
Contains the notebook for Phase 2: labelling technology clusters and extracting early-stage features.

## Contents
- `phase2_growth_drivers.ipynb` — Growth labelling, early-stage feature extraction, and interpretable model training.

## Inputs
- `data/outputs/phase1/cluster_assignments.parquet`
- `data/outputs/phase1/growth_series.parquet`
- Raw citation data from PatentView

## Outputs
Stored in `data/outputs/phase2/` as Parquet files:
- `growth_labels.parquet` — Binary growth label per cluster (LONG_TERM / SHORT_LIVED)
- `early_stage_features.parquet` — Early-stage features for each cluster (windowYears enforced)
- `model_outputs.parquet` — Model predictions and driver importance scores

## Early-Stage Window
Only the first `EARLY_WINDOW_YEARS` (default: 5) of each cluster's time series is used.
This enforces leakage prevention — no future information enters feature computation.

## Features Extracted
- `earlyGrowthRate`
- `growthVolatility`
- `initialTechSize`
- `earlyCitationIntensity` (forward citations per patent within window)
- `citationWeightedImpact`
- `citationDispersion`
