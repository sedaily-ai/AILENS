"""Run from repo root. Preview by default. --generate sends missing scenes to LENS."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'service/frontend'
DIAL = WEB / 'src/widgets/TimemachinePage'
OUT = WEB / 'public/timemachine/eras'
STYLE = """Full bleed panoramic 3:2 fine art print for a Korean newspaper gallery. One coherent South Korean landscape, historically plausible clothing and architecture of YEAR. Hand carved multicolor woodblock poster, restrained Prussian blue outlines, fine expressive faces, subtly speckled warm ivory paper, luminous golden sky, layered jade hills, vermilion accents. A UI will cover the middle half: put the striking large subject on the LEFT centered at x=16%, y=55%, inside the left 29 percent. Frame the extreme RIGHT with secondary details. Spacious quiet center with low receding horizon. Top center MUST be light plain open sky, minimal contrast for dark title. Keep subjects clear of outer 8%. No visible letters, numbers, logos, watermark, border, collage, modern anachronisms or inserted newspaper. """
DECADES = ['warm carved woodcut', 'bold industrial travel lithograph', 'bright offset screenprint',
           'nostalgic film grain', 'vivid digital print', 'contemporary gouache', 'contemporary gouache']


def generate(item):
    from PIL import Image
    from webtoon_image import generate_gpt_image_bytes
    year = item['year']
    target = OUT / f'{year}.webp'
    if target.exists():
        return
    prompt = item['prompt']
    print('start', year, flush=True)
    with NamedTemporaryFile(dir=OUT, suffix='.tmp') as tmp:
        tmp.write(generate_gpt_image_bytes(prompt))
        tmp.flush()
        with Image.open(tmp.name) as im:
            if im.size != (1536, 1024):
                raise ValueError(f'Unexpected size {im.size}')
            with NamedTemporaryFile(dir=OUT, suffix='.tmp') as result:
                im.save(result.name, 'WEBP', quality=85, method=5)
                target.hardlink_to(result.name)
                target.chmod(0o644)
    print('saved', year, target.stat().st_size, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--generate', action='store_true')
    args = parser.parse_args()
    if args.generate:
        # Keep this file descriptor open until the batch finishes (macOS/Linux).
        import fcntl
        lock = Path(__file__).open()
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit('Another batch is running in this checkout') from None
    data = json.loads((WEB / 'src/features/news-feed/components/memory/data/annualScenes.json').read_text())
    prompts = json.loads(Path(__file__).with_name('prompts.json').read_text())
    woodcuts = json.loads(Path(__file__).with_name('woodcuts.json').read_text())
    for year, text in prompts.items():
        prompts[year] = STYLE.replace('YEAR', year) + DECADES[(int(year) - 1960) // 10] + '. ' + text
    for year, text in woodcuts['scenes'].items():
        prompts[year] = woodcuts['style'].replace('YEAR', year) + woodcuts['texture'] + '. ' + text
    prompts.update(json.loads(Path(__file__).with_name('sketches.json').read_text()))
    years = set(map(int, re.findall(r"\[(\d{4}),", (DIAL / 'dialYears.ts').read_text())))
    if len(set(s['year'] for s in data)) != len(data) or any(
        s['year'] not in years or date.fromisoformat(s['date']).year != s['year'] for s in data
    ):
        raise ValueError('Check year, source date and duplicates')
    if not set(map(int, prompts)).issubset(years) or any(str(item['year']) not in prompts for item in data):
        raise ValueError('Check scene prompts against dial years')
    pending = [dict(year=int(y), prompt=prompt) for y, prompt in prompts.items()
               if not (OUT / f'{y}.webp').exists()]
    print('missing', [s['year'] for s in pending], flush=True)
    if not args.generate or not pending:
        return
    sys.path.insert(0, str(ROOT / 'pipelines/common'))
    from webtoon_image import _get_gpt_image_key
    _get_gpt_image_key()
    failed = []
    with ThreadPoolExecutor(4) as pool:
        jobs = {pool.submit(generate, item): item['year'] for item in pending}
        for job in as_completed(jobs):
            try:
                job.result()
            except Exception as e:
                failed.append(jobs[job])
                print('failed', jobs[job], type(e).__name__, flush=True)
    if failed:
        raise SystemExit(f'Review before rerunning: {failed}')


if __name__ == '__main__':
    main()
