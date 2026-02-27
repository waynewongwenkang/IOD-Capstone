# User Story: 02 - Introduce the Patent Dataset

**As a** researcher or analyst,
**I want** the system to introduce and contextualise the patent dataset at the start of the workflow,
**so that** I understand the data source, provenance, time coverage, and fields being used before any analysis begins.

## Acceptance Criteria

*   The dataset source is identified as **PatentView**, providing structured access to USPTO patent data.
*   A five-column summary card is displayed in the landing page **Dataset section** (between Objective and Hypotheses) with: Patent Metadata, Patent Abstracts, US Citations, CPC Classifications, and CPC Titles — each showing an icon, a label, and a row count in monospace font.
*   Row counts displayed: Patent Metadata (~9.3M), Patent Abstracts (~9.3M), US Citations (~77M), CPC Classifications (~58M), CPC Titles (~9.3M).
*   The fields used in the analysis are documented: `title`, `abstract`, `publicationYear`, and forward citation data.
*   Time coverage (earliest and latest publication year in the dataset) is clearly displayed.
*   A brief description explains why patents are used: they are formal, time-stamped records of innovation activity across industries.
*   The dataset introduction is shown before Phase 1 processing begins.
*   The dataset summary is also available at a standalone route `/dataset`.
*   Intermediate outputs are described as stored in **Parquet format** for reproducibility and analytical compatibility.

## Notes

*   This step builds trust in the data foundation before interpretation begins.
*   No computation is triggered by this story — it is a contextualisation step only.
*   Forward citation data is introduced here but is used analytically only from Phase 2 onward.
