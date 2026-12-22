"""Build date availability only, without copying scans. Pass the 지면1면 directory."""
from datetime import date
from pathlib import Path
import json
import sys

root = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / 'service/frontend/src/features/news-feed/components/memory/data/paperMonths.json'
months = {}
for file in root.glob('????/??/????????.jpg'):
    if not file.stem.isdigit() or not file.stat().st_size:
        continue
    day = date.fromisoformat(file.stem)
    key = day.isoformat()[:7]
    if day >= date(1960, 8, 1) and key.replace('-', '/') == file.parent.relative_to(root).as_posix():
        months[key] = months.get(key, 0) | (1 << (day.day - 1))
if not months.get('1960-08', 0) & 1:
    raise ValueError('Missing first edition')
out.write_text(json.dumps(months, sort_keys=True, indent=2) + '\n')
print(len(months), sum(v.bit_count() for v in months.values()), max(months))
