# User Story: 01 - Introduce the Project, Research Question, and Planned Timeline

**As a** researcher or stakeholder reviewing the capstone project,
**I want** the system to open with a clear presentation of the project's motivation, research question, hypotheses, objectives, and planned timeline,
**so that** I understand what the project aims to achieve, the conceptual framing behind it, and how delivery milestones map to the analytical workflow.

## Acceptance Criteria

*   The project introduction is displayed at the start of the prototype interface before any analytical output.
*   The central research question is stated explicitly:
    *"Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?"*
*   Both hypotheses are presented and clearly labelled:
    *   **H1 — Citation Influence Hypothesis**: Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth.
    *   **H2 — Early Signal Hypothesis**: Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.
*   The project objective is framed as producing a **relative growth likelihood score**, not a forecast or guarantee of absolute success. The objective section heading reads **"Interpretable. Not predictive."** and includes a **Model Principles** subsection with four pills: *Pattern-based, not predictive*; *Probabilistic, not deterministic*; *Early-stage signals focused*; *Designed for interpretation*.
*   A **Dataset section** is displayed between the Objective and Hypotheses containing the PatentView (USPTO) five-column summary (Patent Metadata, Patent Abstracts, US Citations, CPC Classifications, CPC Titles) with icons and row counts. The dataset is also reachable via a standalone `/dataset` route.
*   A timeline section documents planned milestones, phase-level deliverables, iteration cycles, and expected completion dates.
*   The three analytical phases (identification, drivers, assessment) are named and sequenced.
*   The interface is minimal and insight-focused; no decorative or marketing content is present.

## Notes

*   Citations are positioned as a proxy for technological influence, not economic success.
*   The timeline tracker supports project governance and alignment between conceptual objectives and implementation milestones.
*   This introduction story is purely presentational — no computation or data loading is triggered.
*   The landing page layout follows the Apple AirPods Max single-page design reference (dark background, off-white typography, Apple blue accent).
*   A standalone `/hypotheses` route is also available, mirroring the H1/H2 cards from the landing page.
