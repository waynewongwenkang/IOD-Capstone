import gdown
from pathlib import Path

URL = 'https://drive.google.com/drive/folders/1RuPx2fbGRMImnhm7x8LVOZ1LxMBepZ4_'
OUT = Path(__file__).resolve().parent / 'drive_phase1_dump'
print('Downloading to', OUT)
OUT.mkdir(parents=True, exist_ok=True)

try:
    res = gdown.download_folder(url=URL, output=str(OUT), quiet=False, use_cookies=False, remaining_ok=True)
    print('gdown returned:', type(res), res if res else 'None')
except Exception as e:
    print('gdown exception:', e)

print('Done')
