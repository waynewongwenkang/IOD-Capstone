# Experiment E1 — Comparative Evaluation of Existing MPNet vs. TF-IDF Taxonomies (`O02.2`)

| Field | Value |
|---|---|
| **Experiment ID** | `E1` |
| **Document ID** | `DOC-EXP-E1` |
| **Execution Date** | 2026-12-13 |
| **Approval Authority** | Decision `D1` (Partial — E1 approved for execution; **no canonical taxonomy selected without user review**) |
| **Execution Mode** | Strictly read-only on local CPU (Node.js + DuckDB + cached offline `Xenova/all-MiniLM-L6-v2`). Zero retraining; zero artifact writes. |
| **Linked IDs** | `DR-03`, `AR-01`, `AM-03`–`AM-06`, `DEC-005`, `DEC-016`, `CR-001` |

---

## 1. Objective & Sampling Design

Compare the two restored full-corpus Phase 1 `v2` taxonomies — **Taxonomy B (`mpnet`)** and **Taxonomy C (`tfidf`)**, both partitioning all `9,361,444` USPTO patents (`1976–2025`) into `K = 200` clusters — across all ten O02.2 evaluation dimensions.

- **Matched Patent Sample (Identical `patent_id`s for Both Taxonomies):** Deterministic hash sample `(hash(patent_id) % 47) = 0` yielding **`n = 198,739` patents** spanning `1976–2025`, of which **`n = 179,095` patents** have at least one valid 4-character CPC subclass in `data/outputs/phase1/app_lookups/phase1_patent_cpc.parquet` (covering `634` distinct CPC subclasses across all `8` CPC sections `A–H`).
- **Full-Corpus Exact Metrics:** Cluster population distributions, growth-series temporal properties, centroid geometry (`200` centroids), top-term lexical specificity (`2,000` terms), label uniqueness (`200` labels), and pipeline timings (`phase1_*_status.json`) were evaluated over **100% of clusters/metadata**.

---

## 2. Executive Comparison Scorecard

| Dimension | Metric | Taxonomy B (`v2 mpnet`) | Taxonomy C (`v2 tfidf`) | Interpretation & Caveat |
|---|---|---:|---:|---|
| **1. Population Distribution** | Min / Median / Max docs | `17,452` / `44,211` / `151,480` | `9,482` / `32,364` / `584,180` | Balance alone is **not** proof of quality; however, TF-IDF's `584k` top cluster (`6.2%` of all US patents) is a low-purity catch-all. |
| | Gini / HHI (uniform=`0.005`) / Eff. $K$ | `0.1769` / `0.00565` / `189.1` | `0.4252` / `0.01276` / `135.6` | TF-IDF concentrates `26.28%` of all patents in its top 10 clusters vs `10.54%` for MPNet. |
| **2. CPC Consistency & Purity** *(External Ground Truth, `n=179,095`)* | Weighted CPC Subclass Purity | **`29.00%`** (unweighted `29.27%`) | `17.25%` (unweighted `21.49%`) | MPNet aligns substantially better with USPTO expert CPC classifications (+11.75 pp weighted). |
| | Weighted CPC Section Purity | **`60.23%`** (unweighted `60.01%`) | `42.54%` (unweighted `47.91%`) | MPNet groups patents within the same broad CPC section (`A–H`) 17.7 pp more consistently. |
| | Cond. Entropy $H(\text{CPC} \mid \text{Cluster})$ ↓ | **`3.126` nats** | `4.130` nats | Lower entropy confirms tighter technical concentration per cluster in MPNet. |
| | **NMI(Cluster, CPC Subclass)** ↑ | **`0.3939`** | `0.2068` | MPNet achieves **1.90× higher** normalised mutual information with USPTO CPC subclasses. |
| **3. Cross-Taxonomy Agreement** | Matched-Sample NMI / ARI (`n=198,739`) | `NMI = 0.2859` | **`ARI = 0.0481`** | Near-orthogonal partitions; proves why cross-taxonomy ID lookups produce invalid results. |
| **4. Technology Coverage** | Distinct Dominant CPC Subclasses | **`96`** of `634` | `48` of `634` | MPNet covers **2×** as many distinct primary technology subclasses. |
| | Dominant CPC Sections Covered | `7/8` (`A:28, B:37, C:11, E:1, F:14, G:71, H:38`; missing `D`) | `6/8` (`A:30, B:34, C:8, F:6, G:83, H:39`; missing `D, E`) | Both miss Section `D` (Textiles/Paper); TF-IDF also misses Section `E` and over-allocates to `G` (`83` clusters). |
| **5. Centroid Separation** | Centroid Space Dims | `50-d` (`IncrementalPCA`) | `120-d` (`TruncatedSVD`) | Raw Euclidean distances are **not** directly comparable across different dimensionalities. |
| | Nearest-Neighbour Cosine Dist (min / p10 / med) | `0.0678` / `0.1569` / `0.2595` | **`0.0002` / `0.0072`** / `0.2527` | **Critical finding:** >10% (20+) of TF-IDF centroids are near-duplicate collapsed clusters (`cos dist < 0.0072`). |
| **6. Semantic Coherence** | Intra-Cluster Top-10 Term Cosine (min / med / mean) | **`0.2723`** / `0.3701` / **`0.3748`** | `0.2282` / `0.3636` / `0.3649` | MPNet slightly higher mean & higher floor; mild embedding-family affinity caveat applies (see §4). |
| **7. Interpretability & Lexical Specificity** | Label-to-Term Cosine Alignment (min / med / mean) | **`0.1893`** / `0.3521` / `0.3598` | `0.0732` / **`0.3940`** / **`0.3813`** | TF-IDF has slightly higher median label alignment, but much weaker worst-case floor (`0.0732`). |
| | Unique Top Terms / Single-Cluster Terms | `742/2000` (`37.1%`) / `472` (`63.6%`) | **`865/2000` (`43.3%`)** / **`563` (`65.1%`)** | TF-IDF produces more lexically distinct top terms; **both** suffer from boilerplate leakage (`method` in `157` MPNet / `106` TF-IDF clusters!). |
| | Unique Gemini Cluster Labels | **`198/200`** | `190/200` (10 duplicate names) | TF-IDF's collapsed centroids yield 5× more duplicate cluster names. |
| **8. Temporal Suitability** | Active Years / Birth Years | All `200/200` born `1976`; `0` clusters `<50` yrs | `195` born `1976` (`5` in `1977–1982`); `12` clusters `<50` yrs (`min=36`) | Both suffer severe 1976 left-truncation; TF-IDF has slightly higher temporal share dispersion (`median CV 0.374` vs `0.324`, `65` vs `49` clusters with `≥50%` post-2015 patents). |
| **9. Stability (Measurable)** | Multi-Seed / Subsample Stability | **Not measurable without retraining** | **Not measurable without retraining** | Only chunk-completion hygiene verified (all 94/94 chunks `status: done`, `error: null`). |
| **10. Reproducibility & Compute** | Source Notebook in Repo | **Missing** (Colab `v2` absent) | **Missing** (Colab `v2` absent) | **Shared reproducibility blocker** for both tracks until Colab `v2` notebook is committed. |
| | Recorded Pipeline Wall Time (`status.json`) | Embed `20.4 min` (GPU) + Cluster `1.0 min` + Postprocess ~`40 min` (~`2.7 hr` span) | Embed/SVD `3.1 min` (CPU) + Cluster `1.3 min` + Postprocess ~`12 min` (~`20 min` span) | TF-IDF is ~`6–8×` faster and CPU-only; MPNet requires Colab GPU for embedding regeneration (`322 KB` PCA vs `125.8 MB` SVD model). |

---

## 3. Extreme Cluster Inspection (Qualitative Interpretability Evidence)

### Taxonomy B (`v2 mpnet`)
- **Top 5 Largest:** `#68 Sports and Recreational Equipment` (`151,480`), `#111 Food and Beverage Containers` (`124,049`), `#149 Medicinal Chemistry Inhibitors` (`107,282`), `#97 Printing and Imaging Technologies` (`105,709`), `#185 Chemical Production Methods` (`90,512`).
- **Bottom 5 Smallest:** `#127 Robotic Medical Control Systems` (`22,886`), `#42 Wireless Power Transfer Technology` (`21,723`), `#84 Touchscreen Display Technology` (`18,656`), `#129 Image Forming Apparatus` (`18,576`), `#173 Fuel Cell Vehicle Technology` (`17,452`).
- **Observation:** Even the smallest MPNet clusters represent recognisable, specific modern technology domains (`Touchscreen Display`, `Fuel Cell Vehicle`, `Wireless Power Transfer`).

### Taxonomy C (`v2 tfidf`)
- **Top 5 Largest:** `#192 Smart Actuator Holders` (`584,180`), `#32 Household and Laboratory Equipment` (`368,333`), `#127 Adaptive Laser Tracking Systems` (`265,138`), `#157 Portable Measurement & Protection Devices` (`257,478`), `#122 Carbon-based Material Processing` (`235,689`).
- **Bottom 5 Smallest:** `#117 Wireless Communication Systems` (`11,954`), `#133 3D Printing Technologies` (`10,393`), `#2 Adjustable Support Systems` (`10,265`), `#114 Systems and Methods` (`9,881`), `#199 Data Systems and Processing` (`9,482`).
- **Observation:** TF-IDF exhibits both a massive catch-all cluster (`#192`: `584,180` patents) and generic patent-boilerplate clusters (`#114 Systems and Methods`, `#199 Data Systems and Processing`), consistent with its `p10` nearest-neighbour centroid cosine distance of `0.0072` and `10` duplicate labels.

---

## 4. Explicit Methodological Limitations of Experiment E1 Metrics

1. **CPC Purity Proxy Limitation:** Primary CPC was selected via `MIN(cpc_code)` per patent (`phase1_patent_cpc.parquet` lacks `cpc_sequence`), which approximates primary classification alphabetically rather than by USPTO sequence rank. Furthermore, cross-disciplinary technologies (e.g., AI-in-healthcare) legitimately span multiple CPC subclasses, so high CPC purity is a useful external validity signal but not a sole definition of technological coherence.
2. **Embedding-Family Affinity Limitation:** Intra-cluster top-term coherence and label-to-term alignment were scored using offline `Xenova/all-MiniLM-L6-v2` (a Sentence-Transformer model). Because MPNet is also a Sentence-Transformer model, `MiniLM` coherence scores may exhibit mild affinity toward MPNet; therefore lexical specificity and external USPTO CPC NMI are reported alongside semantic coherence.
3. **Cross-Space Centroid Distance Limitation:** MPNet centroids live in `50-d` `IncrementalPCA` space while TF-IDF centroids live in `120-d` `TruncatedSVD` space. Raw Euclidean magnitudes are not directly comparable across dimensionalities; only near-zero cosine-distance collapse detection (`0.0002` / `p10 = 0.0072` in TF-IDF) is scale-invariant and diagnostic.
4. **Top-Term Boilerplate Contamination:** Both `v2` tracks contain unstripped patent boilerplate in `top_terms` (`method` in `157/200` MPNet and `106/200` TF-IDF clusters; `device` in `120` / `84`), which depresses semantic coherence and lexical uniqueness for both tracks.
5. **No Multi-Seed Stability Test:** Per O02.2 constraints (no full-scale retraining), multi-seed `MiniBatchKMeans` ARI stability could not be measured.
6. **Population Balance Caution:** Balanced cluster sizes (`Gini = 0.1769` in MPNet) do **not** inherently prove superior clustering quality, because true technological domains naturally vary in volume. Quality must be judged primarily on external CPC NMI (`0.3939` vs `0.2068`), absence of centroid collapse, and domain interpretability.

---

## 5. Decision Summary (No Selection Made)

Per Decision `D1`, **no canonical taxonomy is selected here**. This scorecard is submitted for user review to inform Decision `D1` (whether to adopt **Taxonomy B `mpnet`**, **Taxonomy C `tfidf`**, or defer canonical selection until `E2` tests look-ahead clustering alternatives).

---

## 6. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | O02.2 Experiment E1 Execution | Completed read-only comparative evaluation of existing MPNet vs. TF-IDF taxonomies on matched 198,739-patent sample and full-corpus artifacts. |
