"""Measure server time and bytes for TrackIQ. Run from the project directory."""
import argparse
import json
from pathlib import Path
import statistics
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument('clips', nargs='*', type=Path)
parser.add_argument('--url', default='http://127.0.0.1:3031/api/analyze')
parser.add_argument('--convert', action='store_true', help='force normalization via MIME type')
args = parser.parse_args()
clips = args.clips or [Path(f'public/clips/{name}.mp4') for name in ('sprint', 'start', 'jump', 'sprint')]
results = []
for clip in clips:
    mime = 'application/octet-stream' if args.convert else 'video/mp4'
    event = 'Salto in lungo' if clip.stem == 'jump' else '60 m' if clip.stem == 'start' else '100 m'
    start = time.monotonic()
    blob = subprocess.check_output(['curl', '--fail', '--silent', '--show-error', '-F', 'event=' + event,
                                    '-F', 'level=Agonista', '-F', f'video=@"{clip}";type={mime}', args.url])
    elapsed = time.monotonic() - start
    if blob.startswith(b'{'):
        raise RuntimeError(json.loads(blob).get('error'))
    size = int.from_bytes(blob[:4], 'big')
    meta = json.loads(blob[4:4+size])
    stats = meta['stats']
    assert len(blob) == 4 + size + stats['mediaBytes']
    stats.update(bytes=len(blob), wallSeconds=round(elapsed, 3), file=clip.name,
                 samples=len(meta['data']['poses']), duration=meta['data']['duration'])
    # Use the same price model as the application.
    amount = subprocess.check_output(['node', '--input-type=module', '-e',
        "import {estimate} from './src/cost.js';console.log(estimate(JSON.parse(process.argv[1])).total)",
        json.dumps(stats)])
    stats.update(usd=float(amount))
    results.append(stats)
    print(json.dumps(stats), flush=True)
print('Medie', {key: statistics.mean(item[key] for item in results)
                 for key in ('wallSeconds', 'bytes', 'usd')})
