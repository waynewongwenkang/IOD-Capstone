# User Story: 07 - Train an Interpretable Model to Identify Drivers of Sustained Growth

**As a** data scientist,
**I want** to train an interpretable statistical or machine learning model on the early-stage features and growth labels,
**so that** I can test whether early citation signals and growth characteristics are associated with sustained long-term growth and identify which early signals matter most.

## Acceptance Criteria

*   The model is trained using early-stage features from Story 06 and growth labels from Story 05.
*   The model is evaluated on a held-out test set to assess generalisation; train/test split uses a fixed random seed.
*   The model type prioritises **interpretability** — feature importances or coefficients must be extractable and explainable.
*   The contribution of each feature to the model's output is reported (e.g., feature importance, coefficient, or SHAP values).
*   The model explicitly tests whether early citation signals (H1, H2) are associated with sustained growth outcomes.
*   Model outputs, feature importances, and evaluation metrics are stored in Parquet format.
*   No future-information leakage: the model only sees early-stage features, never full historical trajectories or labels from the same cluster at inference time.

## Notes

*   Interpretability is emphasised over predictive performance — a simpler, explainable model is preferred over a high-performing black box.
*   Relevant model types: logistic regression, decision tree, gradient boosted tree with SHAP, or similar.
*   The analysis tests H1 (citation influence) and H2 (early citation intensity) as named hypotheses.
*   Driver importance outputs feed directly into the Phase 2 UI summary component (`Phase2DriversSummary`).
