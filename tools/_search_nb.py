import json
keywords = ['to_csv', 'anchor_inference', 'anchor_stability', 'anchor_summary', 'focal_inference']
with open(r'c:\Users\Wayne\OneDrive\IOD Capstone\notebooks\phase2\Phase 2.ipynb', 'r', encoding='utf-8') as f:
    nb = json.load(f)
print(f'Total cells: {len(nb["cells"])}')
for i, cell in enumerate(nb['cells']):
    src = ''.join(cell['source'])
    if any(kw in src for kw in keywords):
        print(f'\n=== Cell {i+1} ({cell["cell_type"]}) ===')
        print(src[:3000])
