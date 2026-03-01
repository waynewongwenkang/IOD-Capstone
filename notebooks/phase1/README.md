# Phase 1 — Technology Identification and Growth Tracking

## Purpose
Contains the Colab prototype notebook for Phase 1 of the capstone analytical pipeline.

## Contents
- `Phase 1 TD-IDF.ipynb` — NLP preprocessing, vectorisation, and unsupervised clustering of patent titles and abstracts from the PatentView dataset. Includes a schema validation cell (cells 47–49) that asserts required columns, non-empty rows, and integer dtype on `year`/`clusterId` for both handover Parquet files.

## Inputs
- Raw patent records from PatentView/USPTO (title, year)

## Outputs
Stored in `data/outputs/phase1/` as Parquet files:

### `cluster_assignments.parquet` — Shape: ~9.36M × 5
| Column | Description |
|--------|-------------|
| `patent_id` | USPTO patent ID |
| `year` | Publication year |
| `clusterId` | Numeric cluster ID |
| `title` | Patent title |
| `clusterName` | Human-readable cluster label (e.g. `"Light Sources, Optical Systems, Displays"`) |

### `growth_series.parquet` — Shape: 5,969 × 3 (~127 clusters × years 1976–present)
| Column | Description |
|--------|-------------|
| `clusterId` | Numeric cluster ID |
| `year` | Year |
| `count` | Annual patent count |

## Notes
- Phase 1 focuses purely on structural grouping and growth tracking.
- Citation-based analysis is introduced in Phase 2 only.
- No outcome labels or future information are used in this phase.
- Random seed is set and documented within the notebook for reproducibility.
- `clusterName` is generated as a human-readable label — use for UI display.
