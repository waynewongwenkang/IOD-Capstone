# Phase 3 — Assessment of Emerging Technologies

> ⚠️  **Work in progress.** The notebook has not yet been completed.
> Once `phase3_scoring.ipynb` is finished, drop the output Parquet files and update:
> - `data/outputs/phase3/README.md` (actual column names and types)
> - `types/index.ts` (Phase 3 section marked as placeholder)

## Purpose
Contains the notebook for Phase 3: applying the trained model to recent or emerging technology clusters.

## Contents
- `phase3_scoring.ipynb` — Relative growth likelihood scoring for emerging clusters.

## Inputs
- `data/outputs/phase2/early_stage_features.parquet` (feature schema only — no labels)
- `data/outputs/phase2/model_outputs.parquet` (trained model artefact)
- Early-stage data from emerging clusters (first `EARLY_WINDOW_YEARS` only)

## Outputs
Stored in `data/outputs/phase3/` as Parquet files:
- `likelihood_scores.parquet` — Relative growth likelihood score and rank per cluster

## Constraints
- Only early-stage data is used — no outcome information permitted.
- Scores are relative likelihood indicators, not absolute predictions.
- Labels from Phase 2 must not be passed into this phase.
