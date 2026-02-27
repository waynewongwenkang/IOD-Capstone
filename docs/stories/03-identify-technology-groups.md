# User Story: 03 - Identify Technology Groups via NLP Clustering

**As a** data scientist,
**I want** to process patent title and abstract text using NLP techniques and group patents into technology clusters using unsupervised methods,
**so that** related patents are organised into coherent clusters, each representing a distinct technology domain.

## Acceptance Criteria

*   Patent titles and abstracts are cleaned and normalised (lowercasing, punctuation removal, stopword handling).
*   Text is tokenised and converted into numerical vector representations suitable for clustering.
*   An unsupervised clustering algorithm groups patents based on textual similarity.
*   Each cluster is assigned a unique `clusterId` and a descriptive `clusterName` derived from representative terms.
*   Cluster assignments are output as a structured Parquet dataset with columns: `patent_id`, `year`, `clusterId`, `clusterName`, `title`.
*   Clustering parameters and random seeds are recorded to support reproducibility.
*   Phase 1 focuses solely on structural grouping — no citation analysis is conducted in this phase.

## Notes

*   Text similarity is used as a proxy for technical relatedness between patents.
*   Clustering is sensitive to vectorisation choice and hyperparameter settings; these should be documented.
*   The `clusterName` column enables human-readable identification of technology groups in downstream UI components.
