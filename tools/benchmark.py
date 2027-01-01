"""Check local text estimators against published counts and an independent tokenizer.

See docs/accuracy.md for input versions. No network calls or model credentials.
"""
import csv
import io
import json
import statistics
import subprocess
import sys
import zipfile
from pathlib import Path

import tiktoken
from tokenizers import Tokenizer

root = Path(__file__).resolve().parents[1]
data = Path(sys.argv[1])
o200k = tiktoken.get_encoding('o200k_base')
gemma = Tokenizer.from_file(str(data / 'gemma4.json'))
if hasattr(gemma, 'compile'):
    gemma = gemma.compile()


def read(archive, name):
    # Read from the ZIP in memory. Avoid differences in platform line endings.
    return archive.read(archive.namelist()[0] + name).decode('utf-8')


def check(title, texts, provider, reference):
    code = """
    const fs = require('node:fs'), vm = require('node:vm');
    for (const file of ['vendor/o200k_base.js', 'vendor/gemma4.js', 'tokens.js'])
      vm.runInThisContext(fs.readFileSync(file, 'utf8'));
    const texts = JSON.parse(fs.readFileSync(0, 'utf8'));
    const provider = process.argv[1];
    const count = provider.startsWith('claude')
      ? t => Tokens.claude(t)[provider === 'claude46' ? 'claude46' : 'tokens']
      : Tokens[provider];
    console.log(JSON.stringify(texts.map(count)));
    """
    result = subprocess.check_output(['node', '-e', code, provider], cwd=root,
                                     input=json.dumps(texts).encode())
    errors = [abs(n - true) / true for n, true in zip(json.loads(result), reference, strict=True)]
    print(f'{title}  n={len(errors)}  mean score={1-statistics.mean(errors):.2%}  '
          f'within 15%={sum(e <= .15 for e in errors)}/{len(errors)}  max error={max(errors):.2%}')


with zipfile.ZipFile(data / 'samples.zip') as archive:
    rows = list(csv.DictReader(io.StringIO(read(archive, 'results/raw.csv'))))
    samples = [r for r in rows if r['model'] == 'opus-4-7' and r['size'] in ('small', 'medium', 'large')]
    texts = [read(archive, f"samples/{r['category']}/{r['sample_file']}") for r in samples]
    assert len(texts) == 48
    check('ChatGPT o200k reference', texts, 'chatgpt', [len(o200k.encode_ordinary(t)) for t in texts])
    check('Opus 4.7 (development)', texts, 'claude', [int(r['input_tokens']) for r in samples])
    previous = {(r['category'], r['sample_file']): int(r['input_tokens']) for r in rows if r['model'] == 'opus-4-6' and r['input_tokens']}
    check('Opus 4.6 (development)', texts, 'claude46', [previous[r['category'], r['sample_file']] for r in samples])
    check('Gemma 4 reference', texts, 'gemini', [len(gemma.encode(t, add_special_tokens=False).ids) for t in texts])

if (data / 'claude_counts.csv').exists():
    texts, counts, previous = [], [], {}
    for name in ('claude_counts.csv', 'claude_counts_extra.csv'):
        with (data / name).open(encoding='utf-8') as f:
            for r in csv.DictReader(f):
                if r['model'] == 'claude-sonnet-4-6':
                    previous[r['repo'], r['path']] = int(r['claude_tokens'])
                if r['model'] != 'claude-sonnet-5-5':
                    continue
                with zipfile.ZipFile(data / (r['repo'] + '.zip')) as archive:
                    text = read(archive, r['path'])
                assert len(text) == int(r['chars'])
                texts.append(text)
                counts.append(r)
    assert len(texts) == 33
    check('ChatGPT o200k (code and documents)', texts, 'chatgpt', [len(o200k.encode_ordinary(t)) for t in texts])
    check('Sonnet 5.5 (code and documents)', texts, 'claude', [int(r['claude_tokens']) for r in counts])
    check('Sonnet 4.6 (code and documents)', texts, 'claude46', [previous[r['repo'], r['path']] for r in counts])
    check('Gemma 4 (code and documents)', texts, 'gemini', [len(gemma.encode(t, add_special_tokens=False).ids) for t in texts])
