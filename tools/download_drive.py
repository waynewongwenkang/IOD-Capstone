"""
download_drive.py
=================
Downloads every file in a Google Drive folder into the correct local
data directory, organised by phase.

SETUP — do this once before running
────────────────────────────────────
1.  Install dependencies:
        pip install google-auth-oauthlib google-api-python-client

2.  Create a Google Cloud project and enable the Drive API:
        https://console.cloud.google.com/apis/library/drive.googleapis.com

3.  Create OAuth 2.0 credentials (Desktop application):
        Console → APIs & Services → Credentials → + Create Credentials
        → OAuth client ID → Desktop app → Download JSON
        Save the file as:  tools/credentials.json

4.  Set DRIVE_FOLDER_ID below to your Google Drive folder ID.
        The folder ID is the long string at the end of the folder URL:
        https://drive.google.com/drive/folders/<FOLDER_ID>

5.  Run:
        py tools/download_drive.py

    On the first run your browser opens for a Google sign-in.
    A token is cached in tools/token.json so future runs are silent.

FOLDER → LOCAL PATH MAPPING
─────────────────────────────
Drive subfolder name (case-insensitive):

    phase1   → data/outputs/phase1/
    phase2   → data/outputs/phase2/
    phase3   → data/outputs/phase3/
    raw      → data/raw/

Files in the root of DRIVE_FOLDER_ID (no subfolder) → data/raw/
Any unrecognised subfolder name → data/outputs/<folder_name>/

Google Docs / Sheets / Slides are exported automatically:
    Docs   → .docx   Sheets → .csv   Slides → .pptx

Large files are streamed in 10 MB chunks — safe for files of any size.
"""

# ── CONFIGURE HERE ────────────────────────────────────────────────────────────

# Paste your Google Drive folder ID (not the full URL — just the ID string).
# Set to your folder by default; can still be overridden by the
# `DRIVE_FOLDER_ID` environment variable or by passing the ID as the
# first command-line argument.
DRIVE_FOLDER_ID = "1l8w2m4IRTmpTvgU6DqsnzgCGVo-0kYoC"

# ─────────────────────────────────────────────────────────────────────────────

import io
import os
import sys
from pathlib import Path

# Allow overriding the configured DRIVE_FOLDER_ID via environment variable
# or a command-line argument (first arg). This makes the script easier to
# run in CI or without editing the file.
DRIVE_FOLDER_ID = os.environ.get("DRIVE_FOLDER_ID", DRIVE_FOLDER_ID)
if len(sys.argv) > 1 and sys.argv[1].strip():
    DRIVE_FOLDER_ID = sys.argv[1].strip()

# ---------------------------------------------------------------------------
# Dependency guard for Google client libs — if missing we fall back to a
# public (no-auth) scraping mode. Do not exit here because public-mode can
# still work for publicly shared Drive folders.
# ---------------------------------------------------------------------------
HAS_GOOGLE_LIBS = True
try:
    from google.auth.transport.requests import Request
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

# Optional dependency for public-mode scraping
try:
    import requests
    import re
    from urllib.parse import unquote
    HAS_REQUESTS = True
except Exception:
    HAS_REQUESTS = False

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
}

# Default destination for files that live in the root of DRIVE_FOLDER_ID
DEFAULT_DEST = REPO_ROOT / "data" / "raw"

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
# Public-folder fallback (no-auth)
# ---------------------------------------------------------------------------
def public_list_file_ids(folder_id: str) -> list[str]:
    """Scrape a public Drive folder page to extract file IDs.

    This only works for folders shared "anyone with the link".
    """
    if not HAS_REQUESTS:
        raise RuntimeError("requests is required for public-mode: py -m pip install requests")

    url = f"https://drive.google.com/drive/folders/{folder_id}"
    resp = requests.get(url)
    if resp.status_code != 200:
        raise RuntimeError(f"Failed to fetch folder page (status={resp.status_code})")

    html = resp.text
    ids = set(re.findall(r"/file/d/([a-zA-Z0-9_-]+)", html))

    # Additional heuristics: data-id attributes, JSON-like "id":"..." and
    # Drive's AF_initDataCallback payloads which sometimes embed file ids.
    ids.update(re.findall(r'data-id="([a-zA-Z0-9_-]+)"', html))
    ids.update(re.findall(r'"id"\s*:\s*"([a-zA-Z0-9_-]{10,})"', html))

    # AF_initDataCallback blocks: try to extract their JSON-like payload and
    # search inside for file ids. This is best-effort and tolerant of errors.
    for m in re.finditer(r"AF_initDataCallback\((\{.*?\})\);", html, re.S):
        payload = m.group(1)
        ids.update(re.findall(r'"([a-zA-Z0-9_-]{20,})"', payload))

    # Finally, fallback to any hrefs that look like drive file links
    ids.update(re.findall(r"https://drive.google.com/open\?id=([a-zA-Z0-9_-]+)", html))

    # Filter out short false positives
    result = [i for i in ids if len(i) >= 10]
    return result


def public_download_by_id(file_id: str, dest_dir: Path) -> None:
    """Download a file by ID using the public `uc?export=download` endpoint.

    This is a best-effort implementation and may fail for very large files
    or some Workspace types. It works for many common file types if the
    folder is publicly shared.
    """
    if not HAS_REQUESTS:
        raise RuntimeError("requests is required for public-mode: py -m pip install requests")

    dest_dir.mkdir(parents=True, exist_ok=True)
    session = requests.Session()
    dl_url = f"https://drive.google.com/uc?export=download&id={file_id}"
    resp = session.get(dl_url, stream=True)

    # Try to obtain filename from headers
    cd = resp.headers.get("content-disposition")
    if cd:
        m = re.search(r'filename\*?=([^;]+)', cd)
        if m:
            filename = m.group(1).strip().strip('"')
            filename = unquote(filename)
        else:
            filename = file_id
    else:
        filename = file_id

    local_path = dest_dir / filename
    with open(local_path, "wb") as f:
        for chunk in resp.iter_content(chunk_size=CHUNK_SIZE):
            if chunk:
                f.write(chunk)

    print(f"  downloaded {filename} → {local_path.relative_to(REPO_ROOT)}")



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

def download_file(service, file_id: str, mime_type: str, name: str, dest_dir: Path) -> None:
    """Stream-download one file into dest_dir, preserving its Drive name."""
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
        print(f"  download  {name!r}  →  {local_path.relative_to(REPO_ROOT)}", end="", flush=True)
        request = service.files().get_media(fileId=file_id)

    # Stream into a BytesIO buffer then flush to disk
    buf = io.BytesIO()
    downloader = MediaIoBaseDownload(buf, request, chunksize=CHUNK_SIZE)

    done = False
    while not done:
        _, done = downloader.next_chunk()
        print(".", end="", flush=True)

    local_path.write_bytes(buf.getvalue())
    size_kb = len(buf.getvalue()) / 1024
    print(f"  {size_kb:,.0f} KB")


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
            try:
                download_file(service, item_id, mime, item_name, local_dir)
                downloaded += 1
            except Exception as exc:
                print(f"\n  [warn] failed to download {item_name!r}: {exc}")
                skipped += 1

    return downloaded, skipped


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main() -> None:
    if DRIVE_FOLDER_ID == "YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE":
        print(
            "\n[error] DRIVE_FOLDER_ID has not been set.\n"
            "Open tools/download_drive.py and replace the placeholder at the top.\n"
        )
        sys.exit(1)

    print("\nGoogle Drive → local project download")
    print("=" * 50)
    print(f"  Folder ID : {DRIVE_FOLDER_ID}")
    print(f"  Repo root : {REPO_ROOT}")

    print("\nAuthenticating …")
    service = None
    if HAS_GOOGLE_LIBS:
        service = authenticate()
        if service:
            print("  authenticated ✓")

    # If we have a Drive service, use the authenticated recursive download.
    if service:
        print(f"\nScanning Drive folder (authenticated) …\n")
        downloaded, skipped = process_folder(
            service, DRIVE_FOLDER_ID, DEFAULT_DEST, "root"
        )
    else:
        # Attempt public (no-auth) fallback
        print("\nNo credentials available. Trying public-folder fallback (no auth)...\n")
        try:
            ids = public_list_file_ids(DRIVE_FOLDER_ID)
        except Exception as exc:
            print(f"[error] public-folder listing failed: {exc}")
            sys.exit(1)

        downloaded = 0
        skipped = 0
        for fid in ids:
            try:
                public_download_by_id(fid, DEFAULT_DEST)
                downloaded += 1
            except Exception as exc:
                print(f"  [warn] failed to download {fid}: {exc}")
                skipped += 1

    print("\n" + "=" * 50)
    print(f"Done.  {downloaded} file(s) downloaded,  {skipped} skipped.")


if __name__ == "__main__":
    main()
