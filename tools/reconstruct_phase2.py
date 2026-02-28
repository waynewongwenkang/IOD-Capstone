"""
reconstruct_phase2.py
=====================
Extracts Phase 2 CSV data from the downloaded Colab notebook (data/raw/Phase 2)
and writes them to data/outputs/phase2/.
Also attempts to download phase2_features_complete.parquet by finding file IDs
embedded in the embedded Drive folder view.
"""

import json
import re
import os
from pathlib import Path

import requests

REPO_ROOT = Path(__file__).resolve().parent.parent
NOTEBOOK_PATH = REPO_ROOT / "data" / "raw" / "Phase 2"
OUT_DIR = REPO_ROOT / "data" / "outputs" / "phase2"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# ── 1. Write CSVs from known notebook output data ────────────────────────────

print("Writing phase2_model_coefficients.csv ...")
coef_csv = """,Survival (Sustained Growth),Empire (Total Impact),Diamond (Future Quality)
early_scale,-0.643724,0.360311,-0.012465
early_growth_slope,0.854795,-0.153085,-0.004582
early_acceleration,-0.326727,-0.203131,-0.005129
early_quality_z,0.0,0.304814,0.056884
"""
(OUT_DIR / "phase2_model_coefficients.csv").write_text(coef_csv.strip(), encoding="utf-8")
print("  OK")

print("Writing phase2_hypothesis_tests.csv ...")
hyp_csv = """Feature,Coefficient,P-Value,Significance,Evidence
early_scale,-0.671812,0.028006,**,Reject H0
early_growth_slope,0.921279,0.00208,***,Reject H0
early_acceleration,-0.336106,0.17852,ns,Weak/Fail
early_volatility,-0.274383,0.437893,ns,Weak/Fail
"""
(OUT_DIR / "phase2_hypothesis_tests.csv").write_text(hyp_csv.strip(), encoding="utf-8")
print("  OK")

print("Writing phase2_model_performance.csv ...")
perf_csv = """Model,Metric,Value,Description
Survival (Logistic),Accuracy,0.7833,Correctly predicted survival 78% of the time
Survival (Logistic),ROC-AUC,0.845,Strong ability to distinguish survivors from non-survivors
Empire (Ridge),R2,-0.0294,Poor prediction of exact magnitude (Scale is hard to predict)
Empire (Ridge),MAE,0.5449,Mean Absolute Error (Log Scale)
Diamond (Ridge),R2,0.5691,Strong prediction of future quality
Diamond (Ridge),MAE,0.0428,Low error in predicting quality percentile
"""
(OUT_DIR / "phase2_model_performance.csv").write_text(perf_csv.strip(), encoding="utf-8")
print("  OK")

# ── 2. Attempt to extract file IDs from embedded folder view (Phase2/v1) ─────

PHASE2_FOLDER_IDS = []  # will be populated if found

print("\nSearching embedded folder view for Phase2 subfolder + file IDs ...")

ROOT_FOLDER = "1l8w2m4IRTmpTvgU6DqsnzgCGVo-0kYoC"
HEADERS = {"User-Agent": "Mozilla/5.0"}

def get_embedded_html(folder_id):
    url = f"https://drive.google.com/embeddedfolderview?id={folder_id}#list"
    resp = requests.get(url, headers=HEADERS, timeout=20)
    return resp.text if resp.status_code == 200 else ""

def extract_entry_ids(html):
    """Return list of Drive entry IDs found in embedded folder HTML."""
    return re.findall(r'entry-([a-zA-Z0-9_\-]{25,})', html)

# Root level
root_html = get_embedded_html(ROOT_FOLDER)
root_ids = extract_entry_ids(root_html)
print(f"  Root entry IDs found: {len(root_ids)}")
for eid in root_ids:
    print(f"    {eid}")

# Try each ID as a potential Phase2 or v1 subfolder
PARQUET_FILE_ID = None
for folder_candidate in root_ids:
    sub_html = get_embedded_html(folder_candidate)
    sub_ids = extract_entry_ids(sub_html)
    if sub_ids:
        print(f"  Subfolder {folder_candidate} has {len(sub_ids)} entries:")
        for eid in sub_ids:
            print(f"    {eid}")
            # Go one level deeper (v1 folder)
            deeper_html = get_embedded_html(eid)
            deeper_ids = extract_entry_ids(deeper_html)
            if deeper_ids:
                print(f"    └── {eid} level-2 entries: {len(deeper_ids)}")
                for did in deeper_ids:
                    print(f"        {did}")

# ── 3. Try direct parquet download with any plausible IDs ────────────────────

print("\nAttempting direct download of phase2_features_complete.parquet ...")

CHUNK = 10 * 1024 * 1024

def try_download(file_id, dest):
    url = f"https://drive.google.com/uc?export=download&id={file_id}"
    s = requests.Session()
    resp = s.get(url, stream=True, timeout=30)
    content = b""
    for chunk in resp.iter_content(chunk_size=CHUNK):
        if chunk:
            content += chunk
    # Basic check: parquet files start with PAR1
    if content[:4] == b"PAR1":
        dest.write_bytes(content)
        print(f"  Downloaded parquet ({len(content)} bytes) → {dest.relative_to(REPO_ROOT)}")
        return True
    return False

parquet_dest = OUT_DIR / "phase2_features_complete.parquet"
if not parquet_dest.exists():
    found = False
    for eid in root_ids:
        if try_download(eid, parquet_dest):
            found = True
            break
    if not found:
        print("  Parquet could not be downloaded via public fallback.")
        print("  Please download phase2_features_complete.parquet from Drive")
        print(f"  and place it in: {OUT_DIR}")
else:
    print(f"  Already exists: {parquet_dest.relative_to(REPO_ROOT)}")

# ── 4. Summary ────────────────────────────────────────────────────────────────
print("\n=== Files in data/outputs/phase2/ ===")
for f in sorted(OUT_DIR.iterdir()):
    print(f"  {f.name}  ({f.stat().st_size:,} bytes)")
