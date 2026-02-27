---
applyTo: '**'
---

# Documentation Rules

## Purpose
Ensure uniformity in technical documentation and produce accurate, up-to-date artefacts across the capstone project.

This project is an analytical workflow (patent text → clustering → time-series features → interpretable modeling → relative scoring). Documentation must support:
- Reproducibility
- Phase integrity (no leakage)
- Traceability from outputs back to raw data and assumptions
- Clear explanation of methodological choices (why, not just what)

## Documentation Standards

### File Documentation Headers
Every significant file should include a documentation header.

    /**
     * @file Phase1Clustering.ts
     * @description Phase 1 pipeline for technology identification and grouping using patent text.
     * @module phase1_clustering
     * @author Team
     * @created 2026-02-01
     * @modified 2026-02-07
     *
     * @inputs
     * - PatentRecord[] (title, abstract, publicationYear)
     *
     * @outputs
     * - cluster_assignments.parquet: patent_id, year, clusterId, title, clusterName
     * - growth_series.parquet: clusterId, year, count
     *
     * @assumptions
     * - Text similarity approximates technical relatedness
     * - No outcome labels are used in Phase 1
     *
     * @dependencies
     * - @/phase1_clustering/preprocessing
     * - @/phase1_clustering/vectorization
     * - @/phase1_clustering/clustering
     */

Mandatory header fields for capstone code:
- @file, @description, @module, @created, @modified
- @inputs and @outputs (phase boundary clarity)
- @assumptions (method transparency)

### Component Documentation (Capstone UI)
UI documentation should reflect the capstone intent: minimal, insight-focused, not interactive-heavy.

    /**
     * Phase2DriversSummary - Displays early-stage drivers associated with long-term growth.
     *
     * @component
     * @category UI/Phase2
     *
     * @description
     * Presents interpretable outputs from Phase 2:
     * - Feature definitions (early growth rate, volatility, initial size)
     * - Driver importance / effect summaries
     * UI is intentionally minimal and prioritises clarity over interaction.
     *
     * @param {Phase2DriversSummaryProps} props
     * @param {DriverSummary[]} props.drivers - Interpretable driver outputs
     * @param {number} props.windowYears - Early-stage window size used for feature extraction
     *
     * @returns {JSX.Element}
     */

Documentation must use capstone-appropriate language:
- dataset introduction, clusters, growth curves, feature drivers, likelihood scoring
- Avoid any financial services, portfolio management, or wealth management framing

### Landing Page Documentation (Capstone UI)
If a landing page is documented, it must note:
- Single-page layout inspired by the Apple AirPods Max design reference
- Minimal, insight-focused content only
- Any background imagery is subtle, low-contrast, and licensed with attribution

### Function Documentation (Research-Grade)
All key analytical functions must document:
- Inputs/outputs
- Leakage protections
- Early-stage window definition
- Edge cases and missing-year handling

    /**
     * Extracts early-stage features from a technology growth time series using the first N years only.
     *
     * @description
     * Computes interpretable early signals used in Phase 2 model training and Phase 3 scoring:
     * - earlyGrowthRate
     * - growthVolatility
     * - initialTechSize
     *
     * Leakage prevention:
     * - Only the first `windowYears` are used.
     * - No future information is permitted.
     *
     * @param series - Technology time series (year → count) — matches growth_series.parquet schema
     * @param windowYears - Number of early years used for feature extraction
     * @returns EarlyStageFeatures object
     *
     * @throws Error if series has fewer than windowYears
     */

### API Documentation (If Present)
If you have API routes, documentation must reflect capstone semantics.

    /**
     * @api {GET} /api/phase1/summary Phase 1 Summary
     * @apiName GetPhase1Summary
     * @apiGroup Phase1
     *
     * @apiDescription
     * Returns clustering summary outputs for technology identification and grouping.
     * No labels or outcome-derived fields are returned.
     *
     * @apiSuccess {Boolean} success
     * @apiSuccess {Object} data
     * @apiSuccess {Object[]} data.clusters Cluster-level summaries
     * @apiSuccess {Number} data.timeCoverageStart First publication year in dataset
     * @apiSuccess {Number} data.timeCoverageEnd Last publication year in dataset
     */

If your capstone does not expose public APIs, keep this section but clarify “internal-only routes”.

## Type Documentation

### Interface Documentation
Types should match the capstone domain (patents, clusters, time series, features, scores).

    /**
     * Represents a technology group identified via text clustering.
     *
     * @interface TechnologyCluster
     *
     * @property {string} clusterId - Cluster identifier
     * @property {number} size - Number of patents assigned to cluster
     * @property {number} startYear - Earliest publication year in cluster
     * @property {number} endYear - Latest publication year in cluster
     * @property {TechTimeSeriesPoint[]} growthSeries - Annual patent counts (field: `count`)
     */

### Enum Documentation
Enums should reflect analysis concepts.

    /**
     * Growth pattern labels derived from historical time series.
     *
     * @enum {string} GrowthLabel
     *
     * @property {string} LONG_TERM - Sustained growth over an extended period
     * @property {string} SHORT_LIVED - Rapid early growth followed by decline
     */
    enum GrowthLabel {
      LONG_TERM = 'LONG_TERM',
      SHORT_LIVED = 'SHORT_LIVED',
    }

## README Documentation

### Project README Template (Capstone)
README should match your transcript structure: research question, dataset, phases, outputs.

    # Tech Evolution Capstone

    > Distinguishing long-term technology growth from short-lived trends using early-stage patent signals.

    ## Research Question
    Can early-stage signals from technology data be used to estimate which technologies are more likely to experience long-term growth?

    ## Dataset
    Source: PatentView (USPTO)
    Fields: title, abstract, publicationYear
    Notes: Patents are used as time-stamped proxies for innovation activity.

    ## System Overview
    Phase 1: Technology identification and grouping (NLP + clustering)
    Phase 2: Drivers of long-term growth (early-stage features + interpretable model)
    Phase 3: Assessment of emerging technologies (relative likelihood scoring)

    ## Outputs
    - Technology groups (clusters)
    - Historical growth curves
    - Early-stage drivers of long-term growth
    - Relative likelihood scores for emerging technologies

    ## Reproducibility
    - Fixed seeds
    - Defined early-stage windowYears
    - No data leakage across phases

### Component README Template (Capstone UI)
UI components should document what insight they convey, and what assumptions they visualise.

    # Phase3ScoringSummary

    > Displays relative growth likelihood scores for emerging technologies using early-stage data only.

    ## Inputs
    - scoreResults: TechScore[]
    - windowYears: number

    ## Notes
    Scores are relative likelihood indicators, not absolute predictions.

## Changelog Documentation
Keep changelog entries relevant to methodology and pipeline changes, e.g.:
- Updated feature definitions
- Changed early-stage window default
- Adjusted clustering parameters
- Improved leakage prevention tests

## Inline Documentation Rules

### Comment Styles
Prefer comments that document:
- Assumptions
- Leakage prevention
- Early-stage window and cutoffs
- Known limitations

    // NOTE: We use the first N years only to avoid future-information leakage.
    // NOTE: Missing years are treated as zero counts after reindexing.
    // TODO: Evaluate sensitivity of results to windowYears.

### Magic Numbers and Constants
Document analytical constants, especially those impacting interpretation.

    /**
     * Default number of early years used to compute early-stage signals.
     * Changing this affects Phase 2 model training and Phase 3 scoring comparability.
     */
    const EARLY_WINDOW_YEARS = 5;

### Complex Algorithm Documentation
When documenting complex steps (vectorisation, clustering, label rules), include:
- Inputs/outputs
- Rationale
- Limitations
- Complexity if relevant

    /**
     * Clustering Pipeline (Phase 1)
     *
     * @description
     * Groups patents into technology clusters using text similarity.
     *
     * Steps:
     * 1) Text cleaning + normalisation
     * 2) Tokenisation
     * 3) Vector representation
     * 4) Unsupervised clustering
     *
     * Limitations:
     * - Clusters are sensitive to vectorisation choice and hyperparameters
     * - Text similarity is a proxy for technical relatedness
     */

## Auto-Generated Documentation

### TypeDoc Configuration
Keep TypeDoc if you want, but align category naming to phases:

- Phase1
- Phase2
- Phase3
- Data
- Features
- Models
- UI
- Utils

If you keep the JSON block, ensure it matches your repo paths.

### Storybook (Optional)
If Storybook is used, component stories should describe capstone UI intent:
- “minimal, insight-focused”
- “shows processing states honestly”
- “no real-time updates”

Avoid financial services, UHNW, or legal framing. Use capstone-appropriate analytical language.

## Documentation Checklist

Before code review, ensure:
- [ ] Dataset source (PatentView/USPTO), time coverage, and fields are documented
- [ ] Each phase has clear inputs/outputs and assumptions
- [ ] Early-stage window definition is documented consistently (windowYears)
- [ ] Leakage prevention is stated wherever features/labels/scores are computed
- [ ] All exported analytical functions include JSDoc
- [ ] Feature definitions are traceable and tested
- [ ] Visualisations have short captions explaining what they show and what they do not claim
- [ ] README reflects the transcript structure (question → dataset → phases → outputs)
- [ ] Changelog tracks methodology-impacting changes
