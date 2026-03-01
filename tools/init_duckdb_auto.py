"""
tools/init_duckdb_auto.py
=========================
Auto-register Parquet and CSV files in a phase output directory as DuckDB
views. This is a lightweight, dynamic alternative to the phase-specific
initialisers that require an explicit registry.

Usage
-----
    py tools/init_duckdb_auto.py --phase PHASE_NAME [--phase-dir PATH] [--force]

Examples
--------
    py tools/init_duckdb_auto.py --phase phase1
    py tools/init_duckdb_auto.py --phase all

Behavior
--------
- Scans the specified phase directory (or all phase output dirs) for
  files with extensions: .parquet, .csv
- Creates a persistent DuckDB database at: data/outputs/<phase>/phaseX.duckdb
- For each file, creates a view named after the filename (sanitised). For
  CSV files `read_csv_auto()` is used, for Parquet `read_parquet()` is used.
- By default, existing views are left intact unless `--force` is provided.

This script is intentionally permissive: it will register whatever files are
present so exploratory SQL over newly-downloaded artefacts is immediate.
"""

from __future__ import annotations

import argparse
import pathlib
import re
import sys

try:
    import duckdb
except ImportError:  # pragma: no cover - auto-install on first use
    import subprocess
    print("duckdb not found — installing...", flush=True)
    subprocess.check_call([sys.executable, "-m", "pip", "install", "duckdb", "-q"])
    import duckdb  # noqa: F811  re-import after install


PHASE_DIRS = {
    "phase1": pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase1",
    "phase2": pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase2",
    "phase3": pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase3",
}


def _posix(p: pathlib.Path) -> str:
    return p.as_posix()


def _sanitise_view_name(name: str) -> str:
    # remove extension and replace non-alphanumeric with underscores
    base = re.sub(r"\.[^.]+$", "", name)
    v = re.sub(r"[^0-9a-zA-Z_]+", "_", base)
    # ensure it doesn't start with a digit (invalid bare identifier in SQL)
    if re.match(r"^[0-9]", v):
        v = "v_" + v
    return v.lower()


def register_phase(phase: str, phase_dir: pathlib.Path, force: bool) -> dict:
    phase_dir = pathlib.Path(phase_dir)
    if not phase_dir.exists():
        return {"phase": phase, "error": f"directory not found: {phase_dir}"}

    db_path = phase_dir / f"{phase}.duckdb"
    con = duckdb.connect(str(db_path))

    registered = []
    skipped = []
    errors = []

    # find parquet and csv files
    files = sorted([p for p in phase_dir.iterdir() if p.is_file() and p.suffix.lower() in {".parquet", ".csv"}])

    for f in files:
        view = _sanitise_view_name(f.name)

        try:
            if not force:
                # check if view exists
                exists = False
                try:
                    res = con.execute(f"SELECT 1 FROM information_schema.views WHERE table_name = '{view}'").fetchone()
                    exists = bool(res)
                except Exception:
                    exists = False

                if exists:
                    skipped.append(f.name)
                    continue

            # create or replace view
            posix = _posix(f)
            if f.suffix.lower() == ".parquet":
                read_expr = f"read_parquet('{posix}')"
            else:
                read_expr = f"read_csv_auto('{posix}')"

            con.execute(f"CREATE OR REPLACE VIEW {view} AS SELECT * FROM {read_expr}")

            # try a row count (catch expensive queries)
            try:
                cnt = con.execute(f"SELECT COUNT(*) FROM {view}").fetchone()
                rows = int(cnt[0]) if cnt else None
            except Exception:
                rows = None

            registered.append({"file": f.name, "view": view, "rows": rows})

            print(f"  [REGISTERED] {f.name} → view: {view} rows: {rows if rows is not None else '—'}")

        except Exception as exc:  # pragma: no cover - runtime error handling
            errors.append({"file": f.name, "error": str(exc)})
            print(f"  [ERROR] {f.name} : {exc}")

    con.close()

    return {"phase": phase, "db": str(db_path), "registered": registered, "skipped": skipped, "errors": errors}


def main() -> None:
    parser = argparse.ArgumentParser(description="Auto-initialise DuckDB views from output folders.")
    parser.add_argument("--phase", default="all", help="phase to initialise (phase1|phase2|phase3|all)")
    parser.add_argument("--phase-dir", help="Override directory for the chosen phase (optional)")
    parser.add_argument("--force", action="store_true", help="Replace existing views")
    args = parser.parse_args()

    phases = [args.phase] if args.phase != "all" else list(PHASE_DIRS.keys())

    results = []
    for p in phases:
        if args.phase_dir:
            dir_path = pathlib.Path(args.phase_dir)
        else:
            dir_path = PHASE_DIRS.get(p)

        print("=" * 70)
        print(f"Auto-init DuckDB for {p}")
        print(f" Directory: {dir_path}")
        print("=" * 70)

        res = register_phase(p, dir_path, args.force)
        results.append(res)

        if res.get("error"):
            print(f"  ERROR: {res['error']}")
        else:
            print(f"  Registered: {len(res['registered'])} view(s)")
            if res["skipped"]:
                print(f"  Skipped (existing): {len(res['skipped'])} files")
            if res["errors"]:
                print(f"  Errors: {len(res['errors'])}")

    print("\nDone.")


if __name__ == "__main__":
    main()
