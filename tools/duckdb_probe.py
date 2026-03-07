#!/usr/bin/env python3
"""
Simple DuckDB + Parquet probe for the repo.
Finds parquet files under data/outputs and prints row counts and up to 3 sample rows.
Run inside the project's activated venv:
  python tools/duckdb_probe.py
"""

import duckdb
import glob
import os
import sys

conn = duckdb.connect(':memory:')
base = os.path.join(os.getcwd(), 'data', 'outputs')

paths = sorted(glob.glob(os.path.join(base, '**', '*.parquet'), recursive=True))
if not paths:
    print('No parquet files found under', base)
    sys.exit(0)

for p in paths:
    print('\n---', p)
    p_unix = p.replace('\\', '/')
    try:
        # Count rows
        cnt = conn.execute(f"SELECT count(*) FROM read_parquet('{p_unix}')").fetchone()[0]
        print('rows:', cnt)
        # Show up to 3 sample rows
        sample = conn.execute(f"SELECT * FROM read_parquet('{p_unix}') LIMIT 3").fetchall()
        if sample:
            print('sample rows:')
            for r in sample:
                print(' ', r)
        else:
            print('sample rows: none')
    except Exception as e:
        print('ERROR reading', p, '->', e)

print('\nDone.')
