"""Calibrate and check upload-size scenarios on the public data in docs/accuracy.md.

Supply both datasets. This is an in-sample description of uncertainty, not
an independent validation. Only the byte count and category reach the JS code.
"""
import csv
import io
import json
import math
import statistics
import subprocess
import sys
import zipfile
from pathlib import Path

from tokenizers import Tokenizer
import tiktoken

data = Path(sys.argv[1])
enc = tiktoken.get_encoding('o200k_base')
gemma = Tokenizer.from_file(str(data / 'gemma4.json'))
if hasattr(gemma, 'compile'):
    gemma = gemma.compile()
samples = []


def read(archive, filename):
    return archive.read(archive.namelist()[0] + filename).decode('utf-8')


def add(kind, text, current, older):
    samples.append(dict(kind=kind, bytes=len(text.encode('utf-8')),
                        chatgpt=len(enc.encode_ordinary(text)),
                        gemini=len(gemma.encode(text, add_special_tokens=False).ids),
                        claude=int(current), claude46=int(older)))


with zipfile.ZipFile(data / 'samples.zip') as archive:
    rows = list(csv.DictReader(io.StringIO(read(archive, 'results/raw.csv'))))
    previous = {(r['category'], r['sample_file']): r['input_tokens'] for r in rows if r['model'] == 'opus-4-6'}
    for row in rows:
        if row['model'] != 'opus-4-7' or row['size'] not in ('small', 'medium', 'large'):
            continue
        category, name = row['category'], row['sample_file']
        kind = 'code' if category.startswith('code_') else 'prose'
        if category in ('json_data', 'json_schema', 'numbers_dense', 'markdown_table'):
            kind = 'data'
        add(kind, read(archive, f'samples/{category}/{name}'), row['input_tokens'], previous[category, name])

for filename in ('claude_counts.csv', 'claude_counts_extra.csv'):
    with (data / filename).open(encoding='utf-8') as f:
        rows = list(csv.DictReader(f))
    previous = {(r['repo'], r['path']): r['claude_tokens'] for r in rows if r['model'] == 'claude-sonnet-4-6'}
    for row in rows:
        if row['model'] != 'claude-sonnet-5-5' or row['kind'] == 'svg':
            continue
        repo, name = row['repo'], row['path']
        kind = {'markdown': 'prose', 'csv': 'data', 'lockfile': 'data', 'data': 'data'}.get(row['kind'], 'code')
        with zipfile.ZipFile(data / f'{repo}.zip') as archive:
            add(kind, read(archive, name), row['claude_tokens'], previous[repo, name])

code = """
const fs = require('node:fs');
const Site = {id: ''};
const meter = require('node:vm').runInNewContext(fs.readFileSync('estimator.js', 'utf8') + '\\nMeter;', {Site, Tokens: {}, TextEncoder});
const samples = JSON.parse(fs.readFileSync(0, 'utf8'));
const output = {};
for (const id of ['chatgpt', 'claude', 'claude46', 'gemini']) {
  Site.id = id === 'claude46' ? 'claude' : id;
  output[id] = samples.map(([bytes, kind]) => meter.fileEstimate(bytes, kind, id === 'claude46' ? '4.6' : 'auto'));
}
console.log(JSON.stringify(output));
"""
inputs = [(r['bytes'], r['kind']) for r in samples]
estimates = json.loads(subprocess.check_output(['node', '-e', code], input=json.dumps(inputs).encode(),
                                              cwd=Path(__file__).resolve().parents[1]))
for provider, values in estimates.items():
    for kind in ('prose', 'code', 'data'):
        cases = [(r, v) for r, v in zip(samples, values, strict=True) if r['kind'] == kind]
        ratios = [r['bytes'] / r[provider] for r, _ in cases]
        rates = [math.floor(min(ratios) * 10) / 10, round(statistics.median(ratios), 1),
                 math.ceil(max(ratios) * 10) / 10]
        errors = [abs(v['tokens'] - r[provider]) / r[provider] for r, v in cases]
        covered = sum(v['low'] <= r[provider] <= v['high'] for r, v in cases)
        print(f'{provider:8} {kind:5} {str(rates):18}  mean error {statistics.mean(errors):.1%}  '
              f'within 15% {sum(e <= .15 for e in errors)}/{len(errors)}  in range {covered}/{len(errors)}')
