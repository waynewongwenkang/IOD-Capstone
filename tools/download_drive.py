"""
download_drive.py
=================
Downloads every file in a Google Drive folder into the correct local
data directory, organised by phase.

SETUP — two modes
──────────────────
MODE A — Authenticated (private OR public folders, full featured)
    1.  Install Google client libs:
            pip install google-auth-oauthlib google-api-python-client
    2.  Create OAuth 2.0 credentials (Desktop app) in Google Cloud Console:
            https://console.cloud.google.com/apis/library/drive.googleapis.com
        Save the JSON as:  tools/credentials.json
    3.  Run:  py tools/download_drive.py
        A browser opens for sign-in on the first run;
        the token is cached at tools/token.json for subsequent runs.

MODE B — Public folder via gdown (no Google credentials needed)
    1.  Install gdown:  pip install gdown
    2.  Run:  py tools/download_drive.py
    gdown downloads files with their real Drive filenames (no hash IDs).
    Only works for folders shared “anyone with the link can view”.

FOLDER → LOCAL PATH MAPPING
─────────────────────────────
Drive subfolder name (case-insensitive):

    phase1   → data/outputs/phase1/
    phase2   → data/outputs/phase2/
    phase3   → data/outputs/phase3/
    raw      → data/raw/

Files in the root of DRIVE_FOLDER_ID (no subfolder) → data/raw/
Version sub-folders such as v1/, v2/ are flattened into their parent:
    Drive phase1/v1/file.parquet  →  data/outputs/phase1/file.parquet

Google Docs / Sheets / Slides are exported automatically (auth mode only):
    Docs   → .docx   Sheets → .csv   Slides → .pptx

Options
    --no-duckdb     Skip the automatic DuckDB view initialisation after download.
    --include-raw   Also download Drive subfolders not mapped to a phase
                    (e.g. Data/ with raw USPTO zip files, Old/ notebooks).
                    By default these large folders are skipped.
"""

# ── CONFIGURE HERE ────────────────────────────────────────────────────────────

# Paste your Google Drive folder ID (not the full URL — just the ID string).
# Set to your folder by default; can still be overridden by the
# `DRIVE_FOLDER_ID` environment variable or by passing the ID as the
# first command-line argument.
DRIVE_FOLDER_ID = "1l8w2m4IRTmpTvgU6DqsnzgCGVo-0kYoC"

# ─────────────────────────────────────────────────────────────────────────────

import io
import time
import os
import sys
from pathlib import Path

# Allow overriding the configured DRIVE_FOLDER_ID via environment variable
# or a command-line argument (first arg). This makes the script easier to
# run in CI or without editing the file.
DRIVE_FOLDER_ID = os.environ.get("DRIVE_FOLDER_ID", DRIVE_FOLDER_ID)
# First non-flag positional arg (if any) overrides DRIVE_FOLDER_ID at module level
_first_pos = next((a for a in sys.argv[1:] if a.strip() and not a.startswith("-")), None)
if _first_pos:
    DRIVE_FOLDER_ID = _first_pos

# ---------------------------------------------------------------------------
# Dependency guard for Google client libs — if missing we fall back to a
# public (no-auth) scraping mode. Do not exit here because public-mode can
# still work for publicly shared Drive folders.
# ---------------------------------------------------------------------------
HAS_GOOGLE_LIBS = True
try:
    from google.auth.transport.requests import Request, AuthorizedSession
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaIoBaseDownload
except ImportError:
    HAS_GOOGLE_LIBS = False
    print(
        "\n[warn] Google API client libraries not found.\n"
        "  If your Drive folder is private you must install them:\n"
        "    py -m pip install google-auth-oauthlib google-api-python-client\n"
        "  Otherwise the script will attempt a public-folder fallback mode.\n"
    )

import re
import shutil
import subprocess
import tempfile

# Optional: requests still used for nothing now (kept in case future helpers need it)
try:
    import requests
    from urllib.parse import unquote
    HAS_REQUESTS = True
except Exception:
    HAS_REQUESTS = False

# gdown — preferred public-folder downloader (real filenames, recursive)
try:
    import gdown
    HAS_GDOWN = True
except ImportError:
    HAS_GDOWN = False

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

REPO_ROOT    = Path(__file__).resolve().parent.parent
TOOLS_DIR    = REPO_ROOT / "tools"
CREDENTIALS  = TOOLS_DIR / "credentials.json"
TOKEN_CACHE  = TOOLS_DIR / "token.json"

# Drive subfolder name  →  local directory (relative to REPO_ROOT)
PHASE_MAP: dict[str, Path] = {
    "phase1": REPO_ROOT / "data" / "outputs" / "phase1",
    "phase2": REPO_ROOT / "data" / "outputs" / "phase2",
    "phase3": REPO_ROOT / "data" / "outputs" / "phase3",
    "raw":    REPO_ROOT / "data" / "raw",
    # NOTE: 'data' and 'old' Drive subfolders are intentionally excluded here.
    # They contain large raw USPTO source files (multi-GB zips) that are not
    # needed for the phase pipelines. Use --include-raw to download them.
}

# Jupyter notebooks (.ipynb) are routed here instead of data/outputs/phaseX/.
# Any .ipynb file arriving from a phase folder goes to notebooks/phaseX/.
NOTEBOOK_MAP: dict[str, Path] = {
    "phase1": REPO_ROOT / "notebooks" / "phase1",
    "phase2": REPO_ROOT / "notebooks" / "phase2",
    "phase3": REPO_ROOT / "notebooks" / "phase3",
}

# Default destination for files that live in the root of DRIVE_FOLDER_ID
DEFAULT_DEST = REPO_ROOT / "data" / "raw"

# ---------------------------------------------------------------------------
# File-type skip lists (applied during relocation — never moved locally)
# ---------------------------------------------------------------------------

# Extensions never downloaded in authenticated mode (pre-download check).
# .png cluster lifecycle plots are large and not needed in the project.
NEVER_DOWNLOAD_EXTENSIONS: frozenset[str] = frozenset({".png"})

# Extensions skipped during gdown relocation (do not move into project tree).
# .png also listed here as a safety net for gdown mode.
# .npy files are allowed — they may be needed by scikit-learn pipelines.
SKIP_EXTENSIONS: frozenset[str] = frozenset({".png"})

# Compound-suffix skip list — checked via str.endswith().
# .tsv.zip = raw USPTO source files (multi-GB); never relocate these.
SKIP_COMPOUND_SUFFIXES: tuple[str, ...] = (".tsv.zip",)

# ---------------------------------------------------------------------------
# Per-phase Drive subfolder IDs
# ---------------------------------------------------------------------------
# Downloading each phase subfolder individually (rather than the root folder)
# avoids pulling down the multi-GB Data/ and Old/ folders.
#
# HOW TO FIND AN ID:
#   Open the phase subfolder in Google Drive → copy the ID from the URL:
#     https://drive.google.com/drive/folders/<FOLDER_ID>
#
# Phase1 ID discovered from gdown run output 2026-02-28.
# Add Phase2 / Phase3 once those Drive subfolders are populated.
PHASE_FOLDER_IDS: dict[str, str] = {
    "phase1": "1RuPx2fbGRMImnhm7x8LVOZ1LxMBepZ4_",
    "phase2": "",  # fill in once Phase 2 data is on Drive
    "phase3": "1evqU8-Rc9XtT6-23mkUEh6jk5JCiF2xU",
}

# Google Drive MIME types for Workspace documents and their export formats
WORKSPACE_EXPORTS: dict[str, tuple[str, str]] = {
    "application/vnd.google-apps.document":     ("application/vnd.openxmlformats-officedocument.wordprocessingml.document",  ".docx"),
    "application/vnd.google-apps.spreadsheet":  ("text/csv",                                                                ".csv"),
    "application/vnd.google-apps.presentation": ("application/vnd.openxmlformats-officedocument.presentationml.presentation", ".pptx"),
}

# Drive API scope — read-only is sufficient
SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]

# Streaming chunk size — 10 MB
CHUNK_SIZE = 10 * 1024 * 1024

# Files at or above this byte count are downloaded with the resumable
# range-request path (writes to .part file; can resume across restarts).
# 100 MB threshold — covers the >1 GB svd_features / sampled_preload files.
LARGE_FILE_THRESHOLD = 100 * 1024 * 1024


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------

def authenticate() -> "googleapiclient.discovery.Resource":
    """Return an authenticated Drive API resource, caching the token."""
    if not CREDENTIALS.exists():
        print(f"\n[warn] credentials.json not found at: {CREDENTIALS}\n")
        return None

    creds = None

    if TOKEN_CACHE.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_CACHE), SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(str(CREDENTIALS), SCOPES)
            creds = flow.run_local_server(port=0)

        TOKEN_CACHE.write_text(creds.to_json(), encoding="utf-8")
        print(f"  token cached → {TOKEN_CACHE}")

    return build("drive", "v3", credentials=creds)


# ---------------------------------------------------------------------------
# Public-folder fallback — gdown based
# ---------------------------------------------------------------------------

def _is_version_folder(name: str) -> bool:
    """Return True if the folder name looks like a version marker (v1, v2, …)."""
    n = name.lower().strip()
    return n.startswith("v") and len(n) > 1 and n[1].isdigit()


def _should_skip(filename: str) -> bool:
    """Return True if this file should be skipped (not relocated locally)."""
    name = filename.lower()
    # Single-extension check (.png, .npy)
    ext = Path(filename).suffix.lower()
    if ext in SKIP_EXTENSIONS:
        return True
    # Compound-suffix check (.tsv.zip, etc.)
    if any(name.endswith(cs) for cs in SKIP_COMPOUND_SUFFIXES):
        return True
    return False


def infer_phase_and_dest(rel_path: str) -> Path | None:
    """
    Infer a phase destination from a relative path produced by gdown.
    Returns a Path under REPO_ROOT if a phase token (phase1/phase2/phase3)
    can be detected (case-insensitive), otherwise None.

    Note: .ipynb files are intentionally NOT redirected here — use
    _maybe_notebook_dest() after calling this function.
    """
    parts = [p for p in Path(rel_path).parts if p and p not in (".",)]
    lower = [p.lower() for p in parts]
    for p in lower:
        # tolerant match: 'phase1', 'phase-1', 'phase 1', 'phase_1'
        m = re.match(r"phase\D*([123])", p)
        if m:
            phase_key = f"phase{m.group(1)}"
            return PHASE_MAP.get(phase_key, REPO_ROOT / "data" / "outputs" / phase_key)
    return None


def _maybe_notebook_dest(current_dest: Path, filename: str) -> Path:
    """
    If *filename* is a Jupyter notebook (.ipynb), redirect it to the
    phase-specific notebooks/ directory (NOTEBOOK_MAP) instead of the
    data/outputs/phaseX/ directory.

    Returns *current_dest* unchanged for all other file types, or when
    the phase cannot be determined from the path.
    """
    if Path(filename).suffix.lower() != ".ipynb":
        return current_dest

    # Reverse-lookup: find which PHASE_MAP entry is an ancestor of current_dest
    for phase_key, phase_data_dir in PHASE_MAP.items():
        if phase_key not in NOTEBOOK_MAP:
            continue
        try:
            current_dest.relative_to(phase_data_dir)
            return NOTEBOOK_MAP[phase_key]
        except ValueError:
            continue

    # Fallback: destination phase not identifiable — keep original
    return current_dest


def should_skip_file(filename: str) -> bool:
    """Compound-suffix check first, then single-extension check."""
    name = filename.lower()
    if any(name.endswith(cs) for cs in SKIP_COMPOUND_SUFFIXES):
        return True
    if Path(filename).suffix.lower() in SKIP_EXTENSIONS:
        return True
    return False


def _relocate_file_by_inference(file_path: Path, tmp_root: Path, default_phase_dir: Path, include_unmapped: bool = False) -> bool:
    """
    Move a single downloaded file into the canonical project layout.
    Returns True if moved, False if skipped.
    """
    rel = file_path.relative_to(tmp_root)
    filename = file_path.name

    if should_skip_file(filename):
        print(f"  [skip]   '{filename}'  (excluded extension)")
        try:
            file_path.unlink(missing_ok=True)
        except Exception:
            pass
        return False

    # Try to infer a phase-based destination from the relative path
    dest = infer_phase_and_dest(str(rel))
    if dest is None:
        # If inference failed, fall back to the default phase dir passed in.
        # If include_unmapped is True and no default is provided, place under data/outputs/<folder>
        if default_phase_dir is not None:
            dest_dir = default_phase_dir
        elif include_unmapped:
            # place under data/outputs/<first_path_segment>
            first = rel.parts[0] if rel.parts else "unmapped"
            dest_dir = REPO_ROOT / "data" / "outputs" / first.lower()
        else:
            dest_dir = DEFAULT_DEST
    else:
        dest_dir = dest

    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / filename

    try:
        shutil.move(str(file_path), str(dest_path))
    except Exception:
        shutil.copy2(str(file_path), str(dest_path))
        try:
            file_path.unlink(missing_ok=True)
        except Exception:
            pass

    print(f"  moved  '{filename}'  →  {dest_path.relative_to(REPO_ROOT)}")
    return True


def _relocate_subfolder(src_dir: Path, dest_dir: Path) -> tuple[int, int]:
    """
    Recursively move every file under src_dir into dest_dir,
    flattening version sub-folders (v1/, v2/, …) into the parent destination.

    Files matching SKIP_EXTENSIONS or SKIP_COMPOUND_SUFFIXES are skipped.
    """
    downloaded, skipped = 0, 0

    for item in sorted(src_dir.iterdir()):
        if item.is_dir():
            if _is_version_folder(item.name):
                # Flatten: v1/ contents go directly into dest_dir
                print(f"  [flatten] {item.name}/  →  {dest_dir.relative_to(REPO_ROOT)}/")
                d, s = _relocate_subfolder(item, dest_dir)
            else:
                d, s = _relocate_subfolder(item, dest_dir / item.name)
            downloaded += d
            skipped    += s
        else:
            if _should_skip(item.name):
                print(f"  [skip]   {item.name!r}  (excluded extension)")
                skipped += 1
                continue
            target_dir = _maybe_notebook_dest(dest_dir, item.name)
            target_dir.mkdir(parents=True, exist_ok=True)
            dest = target_dir / item.name
            shutil.move(str(item), str(dest))
            print(f"  moved  {item.name!r}  →  {dest.relative_to(REPO_ROOT)}")
            downloaded += 1

    return downloaded, skipped


def _relocate_tree(dl_root: Path, include_unmapped: bool = False) -> tuple[int, int]:
    """
    Walk the top-level directory that gdown created (mirroring the Drive
    folder structure) and move every file into the correct local destination
    according to PHASE_MAP + version-folder flattening.

    Layout example:
        dl_root/
            phase1/
                v1/
                    clusters_tfidf.parquet
            phase2/
                phase2_features_complete.parquet
            notes.md                        ← root-level → data/raw/

    include_unmapped (--include-raw flag):
        False (default) — skip Drive subfolders not in PHASE_MAP
                          (e.g. Data/ with raw USPTO zips, Old/ notebooks).
        True            — relocate those folders too (large download).
    """
    downloaded, skipped = 0, 0

    for item in sorted(dl_root.iterdir()):
        if item.is_dir():
            key = item.name.lower().strip()
            if key in PHASE_MAP:
                dest_dir = PHASE_MAP[key]
            elif include_unmapped:
                dest_dir = REPO_ROOT / "data" / "outputs" / item.name.lower()
            else:
                print(f"  [skip]   {item.name}/  (not a phase folder; use --include-raw to download)")
                continue
            print(f"\n[folder] {item.name}/  →  {dest_dir.relative_to(REPO_ROOT)}/")
            d, s = _relocate_subfolder(item, dest_dir)
            downloaded += d
            skipped    += s
        else:
            # Root-level file → data/raw/
            DEFAULT_DEST.mkdir(parents=True, exist_ok=True)
            dest = DEFAULT_DEST / item.name
            shutil.move(str(item), str(dest))
            print(f"  moved  {item.name!r}  →  {dest.relative_to(REPO_ROOT)}")
            downloaded += 1

    return downloaded, skipped


def _gdown_one_phase(phase_key: str, phase_folder_id: str, include_unmapped: bool = False) -> tuple[int, int]:
    """
    Download a single phase subfolder from Google Drive using gdown and
    relocate its contents directly into PHASE_MAP[phase_key].

    By downloading phase subfolders individually (via their specific folder
    IDs rather than the root folder), we avoid the large Data/ and Old/
    folders entirely — those are never downloaded or touched.
    """
    dest_dir = PHASE_MAP.get(phase_key)
    if dest_dir is None:
        print(f"  [warn] {phase_key!r} not in PHASE_MAP — skipped")
        return 0, 0

    url = f"https://drive.google.com/drive/folders/{phase_folder_id}"
    print(f"  URL: {url}")

    with tempfile.TemporaryDirectory(prefix=f"drive_{phase_key}_") as tmp:
        tmp_path = Path(tmp)

        result = None
        try:
            result = gdown.download_folder(
                url=url,
                output=str(tmp_path),
                quiet=False,
                use_cookies=False,
                remaining_ok=True,
            )
        except Exception as gdown_exc:
            # gdown may raise for individual large files (e.g. virus-scan bypass)
            # even with remaining_ok=True.  Check if partial files landed.
            partial = list(tmp_path.rglob("*"))
            if partial:
                print(
                    f"\n[warn] gdown raised: {gdown_exc}\n"
                    f"  {len(partial)} item(s) downloaded before error — proceeding …"
                )
                result = [str(p) for p in partial if p.is_file()]
            else:
                print(f"[error] gdown failed with no files downloaded: {gdown_exc}")
                return 0, 0

        if not result:
            print(
                f"  [warn] gdown returned no files for {phase_key}.\n"
                "  The folder may be private — add tools/credentials.json for authenticated mode."
            )
            return 0, 0

        # gdown places the subfolder contents in one of two ways:
        #  - single wrapper dir: tmp/Phase1/v1/*  (top_level has 1 dir)
        #  - multiple top-level dirs (contents placed directly): tmp/v1/*, tmp/other
        # We must handle both. If gdown created multiple top-level dirs, use tmp_path
        # so we process every sibling (otherwise we'd only process the first one).
        top_level = [p for p in tmp_path.iterdir() if p.is_dir()]
        if not top_level:
            src = tmp_path
        elif len(top_level) == 1:
            src = top_level[0]
            print(f"  gdown folder: {top_level[0].name}")
        else:
            # multiple top-level dirs — process the whole temp root so we don't
            # miss any sibling directories that contain parquet files
            src = tmp_path

        print(f"  Relocating to {dest_dir.relative_to(REPO_ROOT)}/\n")

        # Walk every file under the gdown temp root and relocate using
        # inference-aware single-file mover. This handles cases where
        # gdown places multiple top-level directories or flattens things.
        downloaded, skipped = 0, 0
        for fp in sorted([p for p in src.rglob("*") if p.is_file()]):
            moved = _relocate_file_by_inference(fp, src, dest_dir, include_unmapped=include_unmapped)
            if moved:
                downloaded += 1
            else:
                skipped += 1

    return downloaded, skipped


def gdown_download_phases(include_unmapped: bool = False) -> tuple[int, int]:
    """
    Download each phase's Drive subfolder individually using the IDs in
    PHASE_FOLDER_IDS, then relocate into the correct local directories.

    Each phase is downloaded to its own temp dir → no cross-phase interference.
    Data/ and Old/ Drive folders are never touched.
    Requires:  py -m pip install gdown
    """
    if not HAS_GDOWN:
        print(
            "\n[error] gdown is not installed.\n"
            "  Install it with:  py -m pip install gdown\n"
            "  Then re-run:      py tools/download_drive.py\n"
        )
        sys.exit(1)

    if not any(v.strip() for v in PHASE_FOLDER_IDS.values()):
        print(
            "\n[warn] No phase folder IDs configured in PHASE_FOLDER_IDS.\n"
            "  Open tools/download_drive.py and fill in the IDs.\n"
            "  Find an ID by opening a phase subfolder in Drive and copying it from the URL:\n"
            "    https://drive.google.com/drive/folders/<FOLDER_ID>\n"
        )
        return 0, 0

    total_dl, total_sk = 0, 0

    for phase_key, phase_folder_id in PHASE_FOLDER_IDS.items():
        if not phase_folder_id.strip():
            print(f"\n[{phase_key}] skipped — no folder ID in PHASE_FOLDER_IDS")
            continue
        print(f"\n{'='*50}")
        print(f"[{phase_key}] Downloading subfolder …")
        d, s = _gdown_one_phase(phase_key, phase_folder_id, include_unmapped=include_unmapped)
        total_dl += d
        total_sk += s
        print(f"[{phase_key}] {d} file(s) moved, {s} skipped")

    return total_dl, total_sk



# ---------------------------------------------------------------------------
# Drive helpers
# ---------------------------------------------------------------------------

def list_items(service, folder_id: str) -> list[dict]:
    """Return all immediate children (files + folders) of a Drive folder."""
    items: list[dict] = []
    page_token = None
    query = f"'{folder_id}' in parents and trashed = false"

    while True:
        resp = (
            service.files()
            .list(
                q=query,
                fields="nextPageToken, files(id, name, mimeType, size)",
                pageToken=page_token,
                pageSize=1000,
            )
            .execute()
        )
        items.extend(resp.get("files", []))
        page_token = resp.get("nextPageToken")
        if not page_token:
            break

    return items


def resolve_local_dir(subfolder_name: str | None) -> Path:
    """Map a Drive subfolder name to a local directory path."""
    if subfolder_name is None:
        return DEFAULT_DEST
    key = subfolder_name.lower().strip()
    if key in PHASE_MAP:
        return PHASE_MAP[key]
    # Unknown subfolder → place under data/outputs/<name>
    return REPO_ROOT / "data" / "outputs" / subfolder_name.lower()


# ---------------------------------------------------------------------------
# Download
# ---------------------------------------------------------------------------

DRIVE_DOWNLOAD_URL = "https://www.googleapis.com/drive/v3/files/{file_id}?alt=media&acknowledgeAbuse=true"


def _download_large_file(
    service,
    file_id: str,
    local_path: Path,
    file_size: int,
    max_attempts: int = 6,
) -> None:
    """
    Download a large Drive file using authenticated HTTP range requests.

    Writes chunks directly to a .part file on disk — never loads the entire
    file into memory.  If a .part file already exists (from a previous
    interrupted attempt), the download resumes from the last written byte.

    acknowledgeAbuse=true is included in the URL query string so that
    Drive's virus-scan bypass warning is skipped automatically for files
    you own and trust.

    On success the .part file is renamed to the final local_path.
    """
    # Skip if the final file already exists with the expected size
    if local_path.exists() and file_size > 0 and local_path.stat().st_size == file_size:
        print(f"  already complete ({file_size / 1024 / 1024:,.1f} MB) — skipped")
        return

    part_path = local_path.with_suffix(local_path.suffix + ".part")

    # Build an authenticated session from the credentials embedded in the
    # service object.  AuthorizedSession automatically refreshes tokens.
    session = AuthorizedSession(service._http.credentials)
    url = DRIVE_DOWNLOAD_URL.format(file_id=file_id)

    for attempt in range(1, max_attempts + 1):
        # Determine how many bytes are already on disk
        start_byte = part_path.stat().st_size if part_path.exists() else 0

        if start_byte > 0:
            pct = start_byte / file_size * 100 if file_size else 0
            print(f"  resuming from {start_byte / 1024 / 1024:,.1f} MB  ({pct:.1f}%)", end="", flush=True)
        else:
            print(f"  starting download  ({file_size / 1024 / 1024:,.1f} MB)", end="", flush=True)

        headers = {}
        if start_byte > 0:
            headers["Range"] = f"bytes={start_byte}-"

        try:
            with session.get(url, headers=headers, stream=True, timeout=(30, 120)) as resp:
                if resp.status_code == 416:
                    # Requested range not satisfiable — file already complete
                    print(f"  already complete (HTTP 416) — renaming .part → final")
                    part_path.replace(local_path)  # .replace() overwrites on Windows
                    return
                if resp.status_code not in (200, 206):
                    raise IOError(
                        f"HTTP {resp.status_code}: {resp.text[:200]}"
                    )

                mode = "ab" if start_byte > 0 else "wb"
                bytes_this_session = 0
                with open(part_path, mode) as fh:
                    for chunk in resp.iter_content(chunk_size=CHUNK_SIZE):
                        if chunk:
                            fh.write(chunk)
                            bytes_this_session += len(chunk)
                            if bytes_this_session % (50 * 1024 * 1024) < CHUNK_SIZE:
                                written = part_path.stat().st_size
                                pct = written / file_size * 100 if file_size else 0
                                print(f"\n    {written / 1024 / 1024:,.0f} / {file_size / 1024 / 1024:,.0f} MB  ({pct:.1f}%)", end="", flush=True)
                            print(".", end="", flush=True)

            # Success — .replace() overwrites the destination atomically on Windows
            final_size = part_path.stat().st_size
            part_path.replace(local_path)
            print(f"  done  ({final_size / 1024 / 1024:,.1f} MB)")
            return

        except Exception as exc:
            print(f"\n  [warn] attempt {attempt}/{max_attempts} failed: {exc}")
            if attempt == max_attempts:
                raise
            backoff = min(2 ** attempt, 60)
            print(f"  retrying in {backoff}s …")
            time.sleep(backoff)
            # Re-create session so credentials are refreshed
            session = AuthorizedSession(service._http.credentials)


def download_file(
    service,
    file_id: str,
    mime_type: str,
    name: str,
    dest_dir: Path,
    file_size: int = 0,
) -> None:
    """
    Stream-download one file into dest_dir, preserving its Drive name.

    Two download paths:
    - Small files (< LARGE_FILE_THRESHOLD): MediaIoBaseDownload into BytesIO
      with stall-detect retry.  acknowledgeAbuse=True bypasses virus-scan
      warning pages for trusted files.
    - Large files (>= LARGE_FILE_THRESHOLD): resumable range-request mode
      via _download_large_file — writes directly to a .part file on disk,
      resumes across interruptions, acknowledgeAbuse=true in the URL.
    """
    dest_dir.mkdir(parents=True, exist_ok=True)

    # Google Workspace documents need to be exported to a standard format
    if mime_type in WORKSPACE_EXPORTS:
        export_mime, ext = WORKSPACE_EXPORTS[mime_type]
        local_name = name if name.endswith(ext) else name + ext
        local_path = dest_dir / local_name

        print(f"  export  {name!r}  →  {local_path.relative_to(REPO_ROOT)}", end="", flush=True)
        request = service.files().export_media(fileId=file_id, mimeType=export_mime)
    elif mime_type.startswith("application/vnd.google-apps."):
        # Unsupported Workspace type (e.g. Forms, Sites) — skip
        print(f"  skip    {name!r}  (unsupported Workspace type: {mime_type})")
        return
    else:
        local_path = dest_dir / name

        # Skip if already downloaded with the expected size
        if local_path.exists() and file_size > 0 and local_path.stat().st_size == file_size:
            print(f"  already complete  {name!r}  ({file_size / 1024 / 1024:,.1f} MB) — skipped")
            return

        print(f"  download  {name!r}  →  {local_path.relative_to(REPO_ROOT)}", end="", flush=True)

        # Route large files to the resumable range-request downloader
        if file_size >= LARGE_FILE_THRESHOLD:
            print()  # newline before progress output
            _download_large_file(service, file_id, local_path, file_size)
            return

        # Small file: MediaIoBaseDownload with acknowledgeAbuse=True.
        # acknowledgeAbuse skips Drive's virus-scan warning for trusted files.
        request = service.files().get_media(fileId=file_id, acknowledgeAbuse=True)

    # ── Small-file path: stream into BytesIO, retry on stall ─────────────────
    # Retry only when a stall is detected (zero bytes received for
    # MAX_STALL_CHUNKS consecutive chunks).  Active transfers are never cut.
    MAX_STALL_CHUNKS = 4   # consecutive zero-progress chunks before retry
    MAX_ATTEMPTS = 4       # total download attempts per file

    for attempt in range(1, MAX_ATTEMPTS + 1):
        buf = io.BytesIO()
        downloader = MediaIoBaseDownload(buf, request, chunksize=CHUNK_SIZE)

        done = False
        stall_count = 0
        last_bytes = 0
        stall_error: Exception | None = None

        try:
            while not done:
                _, done = downloader.next_chunk()
                current_bytes = buf.tell()
                if current_bytes == last_bytes:
                    # No new bytes this chunk — count as a stall tick
                    stall_count += 1
                    if stall_count >= MAX_STALL_CHUNKS:
                        raise IOError(
                            f"stalled: no bytes received for {stall_count} consecutive chunks"
                        )
                else:
                    stall_count = 0
                    last_bytes = current_bytes
                print(".", end="", flush=True)
        except Exception as exc:
            stall_error = exc

        if stall_error is None:
            # Successful download
            local_path.write_bytes(buf.getvalue())
            size_kb = buf.tell() / 1024
            print(f"  {size_kb:,.0f} KB")
            break
        else:
            # Only retry on stall; other errors (auth, 404) propagate immediately
            is_stall = "stalled" in str(stall_error).lower() or "timeout" in str(stall_error).lower()
            print(f"\n  [warn] attempt {attempt} failed for {name!r}: {stall_error}")
            if not is_stall or attempt == MAX_ATTEMPTS:
                raise stall_error
            backoff = 2 ** (attempt - 1)
            print(f"  retrying in {backoff}s (stall recovery) ...")
            time.sleep(backoff)
            # Reset request for fresh attempt (acknowledgeAbuse always set)
            if mime_type in WORKSPACE_EXPORTS:
                request = service.files().export_media(fileId=file_id, mimeType=WORKSPACE_EXPORTS[mime_type][0])
            else:
                request = service.files().get_media(fileId=file_id, acknowledgeAbuse=True)


# ---------------------------------------------------------------------------
# Recursive walk
# ---------------------------------------------------------------------------

def process_folder(service, folder_id: str, local_dir: Path, label: str) -> tuple[int, int]:
    """
    Recursively download all files in a Drive folder into local_dir.
    Returns (files_downloaded, files_skipped).
    """
    items = list_items(service, folder_id)
    downloaded, skipped = 0, 0

    for item in items:
        item_id   = item["id"]
        item_name = item["name"]
        mime      = item["mimeType"]

        if mime == "application/vnd.google-apps.folder":
            # Recurse into subfolder. Preserve parent mapping so that
            # hierarchical folders like `phase1` → `v1` are written to
            # `data/outputs/phase1/v1` rather than `data/outputs/v1`.
            if label == "root":
                # Top-level folder: map using PHASE_MAP if recognised
                sub_local = resolve_local_dir(item_name)
            else:
                # Nested folder: if the subfolder looks like a version
                # marker (e.g. 'v1', 'v2'), merge its contents into the
                # parent phase directory rather than creating a nested
                # folder. This maps `phase1/v1` → `data/outputs/phase1`.
                name_l = item_name.lower().strip()
                is_version = False
                if name_l.startswith("v") and len(name_l) > 1 and name_l[1].isdigit():
                    is_version = True

                if is_version:
                    sub_local = local_dir
                else:
                    # Default: create a nested folder under the current path
                    sub_local = local_dir / item_name

            print(f"\n[folder] {label}/{item_name}  →  {sub_local.relative_to(REPO_ROOT)}/")
            d, s = process_folder(service, item_id, sub_local, f"{label}/{item_name}")
            downloaded += d
            skipped    += s
        else:
            # Skip extensions that should never be downloaded (e.g. .png plots)
            if Path(item_name).suffix.lower() in NEVER_DOWNLOAD_EXTENSIONS:
                print(f"  [skip]  {item_name!r}  (excluded extension — not downloaded)")
                skipped += 1
                continue
            try:
                file_size = int(item.get("size") or 0)
                # Route .ipynb files to notebooks/phaseX/ instead of data/outputs/phaseX/
                file_dest = _maybe_notebook_dest(local_dir, item_name)
                download_file(service, item_id, mime, item_name, file_dest, file_size=file_size)
                downloaded += 1
            except Exception as exc:
                print(f"\n  [warn] failed to download {item_name!r}: {exc}")
                skipped += 1

    return downloaded, skipped


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# DuckDB auto-initialisation
# ---------------------------------------------------------------------------

# Maps phase key → init script filename (all in tools/)
_DUCKDB_INIT_SCRIPTS: dict[str, str] = {
    "phase1": "init_phase1_duckdb.py",
    "phase2": "init_phase2_duckdb.py",
    "phase3": "init_phase3_duckdb.py",
}


def run_duckdb_init(phases_touched: set[str]) -> None:
    """
    For each phase in *phases_touched*, run the corresponding DuckDB init
    script so that downloaded Parquet files are immediately queryable.

    Skips a phase if:
    - the init script does not exist yet, or
    - the phase output directory contains no Parquet files.
    """
    print("\n" + "─" * 50)
    print("DuckDB auto-initialisation")

    ran_any = False
    for phase_key in sorted(phases_touched):
        script_name = _DUCKDB_INIT_SCRIPTS.get(phase_key)
        if not script_name:
            continue

        script_path = TOOLS_DIR / script_name
        if not script_path.exists():
            print(f"  [skip] {script_name} not found — skipping {phase_key}")
            continue

        phase_dir = PHASE_MAP.get(phase_key)
        if phase_dir is None:
            continue
        parquet_files = list(phase_dir.glob("*.parquet"))
        if not parquet_files:
            print(f"  [skip] no Parquet files in {phase_dir.relative_to(REPO_ROOT)} — skipping DuckDB init")
            continue

        print(f"  init   {phase_key}  ({len(parquet_files)} parquet file(s))")
        result = subprocess.run(
            [sys.executable, str(script_path)],
            check=False,
        )
        if result.returncode != 0:
            print(f"  [warn] {script_name} exited with code {result.returncode}")
        ran_any = True

    if not ran_any:
        print("  nothing to initialise.")
    print("─" * 50)


def main() -> None:
    if DRIVE_FOLDER_ID == "YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE":
        print(
            "\n[error] DRIVE_FOLDER_ID has not been set.\n"
            "Open tools/download_drive.py and replace the placeholder at the top.\n"
        )
        sys.exit(1)

    # Parse optional flags
    no_duckdb   = "--no-duckdb"   in sys.argv
    include_raw = "--include-raw" in sys.argv

    print("\nGoogle Drive → local project download")
    print("=" * 50)
    print(f"  Folder ID  : {DRIVE_FOLDER_ID}")
    print(f"  Repo root  : {REPO_ROOT}")
    print(f"  DuckDB init: {'disabled (--no-duckdb)' if no_duckdb else 'enabled'}")
    print(f"  Raw folders: {'included (--include-raw)' if include_raw else 'skipped (Data/, Old/ etc.)'}")

    print("\nAuthenticating …")
    service = None
    if HAS_GOOGLE_LIBS:
        service = authenticate()
        if service:
            print("  authenticated ✓")

    # Track which phase directories receive files so we know which DuckDB
    # init scripts to run afterwards.
    phases_touched: set[str] = set()

    # Snapshot pre-download mtime for each phase dir to detect new files
    def _snap(phase_key: str) -> float:
        d = PHASE_MAP.get(phase_key)
        return d.stat().st_mtime if d and d.exists() else 0.0

    pre_snap = {k: _snap(k) for k in PHASE_MAP}

    # If we have a Drive service, use the authenticated recursive download.
    if service:
        print(f"\nScanning Drive folder (authenticated) …\n")
        # If user requests phases-only, enumerate top-level children and
        # process only known phase folders to avoid downloading large raw
        # source folders such as Data/ or Old/.
        if "--phases-only" in sys.argv:
            print("  Phases-only mode: processing only recognised phase subfolders.")
            items = list_items(service, DRIVE_FOLDER_ID)
            downloaded, skipped = 0, 0
            for item in items:
                if item.get("mimeType") == "application/vnd.google-apps.folder":
                    key = item.get("name", "").lower().strip()
                    if key in PHASE_MAP:
                        dest = PHASE_MAP[key]
                        print(f"\n[folder] {item.get('name')}  →  {dest.relative_to(REPO_ROOT)}/")
                        d, s = process_folder(service, item.get("id"), dest, f"root/{item.get('name')}")
                        downloaded += d
                        skipped += s
                    else:
                        print(f"  [skip] {item.get('name')}/  (not a configured phase)")
            
        else:
            downloaded, skipped = process_folder(
                service, DRIVE_FOLDER_ID, DEFAULT_DEST, "root"
            )
    else:
        # No OAuth credentials — use gdown for public Drive folders.
        # gdown preserves real filenames; files are relocated via PHASE_MAP.
        print("\nNo credentials available — using gdown for public-folder download.\n")
        if not HAS_GDOWN:
            print(
                "[error] gdown is not installed. Run:\n"
                "  py -m pip install gdown\n"
                "Then re-run this script."
            )
            sys.exit(1)
        try:
            downloaded, skipped = gdown_download_phases(include_unmapped=include_raw)
        except Exception as exc:
            print(f"[error] gdown download failed: {exc}")
            sys.exit(1)

    print("\n" + "=" * 50)
    print(f"Done.  {downloaded} file(s) downloaded,  {skipped} skipped.")

    # Determine which phase directories received new content
    for phase_key in ("phase1", "phase2", "phase3"):
        d = PHASE_MAP.get(phase_key)
        if d and d.exists():
            if d.stat().st_mtime != pre_snap[phase_key] or list(d.glob("*.parquet")):
                phases_touched.add(phase_key)

    # Auto-initialise DuckDB for each phase that was updated
    if not no_duckdb and phases_touched:
        run_duckdb_init(phases_touched)
    elif not no_duckdb:
        print("\n[info] No phase output directories were updated — DuckDB init skipped.")


if __name__ == "__main__":
    main()
