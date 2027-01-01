"""Prepare synthetic dialogue and public passages with independent counts."""
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

import tiktoken
from tokenizers import Tokenizer

data = Path(sys.argv[1])
o200k = tiktoken.get_encoding('o200k_base')
gemma = Tokenizer.from_file(str(data / 'gemma4.json'))
if hasattr(gemma, 'compile'):
    gemma = gemma.compile()


def measure(text, claude=None):
    return dict(text=text, claude=claude, chatgpt=len(o200k.encode_ordinary(text)),
                gemini=len(gemma.encode(text, add_special_tokens=False).ids))


# No published Claude count for these original messages.
dialogue = [measure(t) for t in (
    'Can you help name a tiny app for planning a walk?',
    'Try “Side Street”, “Walkwise”, or “Footnotes”. Which fits?',
    '第二个不错，有没有中文的？',
    '“步步行”或者“漫步指南”，你喜欢哪一个？',
    '第一个。How would the heading look in HTML?',
    '<h1>步步行 &amp; Walkwise</h1>',
    'Use a boot emoji instead of the ampersand.',
    '<h1>步步行 🥾 Walkwise</h1>',
)]
entries = []
with zipfile.ZipFile(data / 'samples.zip') as archive:
    def read(filename):
        return archive.read(archive.namelist()[0] + filename).decode('utf-8')

    for row in csv.DictReader(io.StringIO(read('results/raw.csv'))):
        if row['model'] == 'opus-4-7' and row['size'] == 'small':
            text = read(f"samples/{row['category']}/{row['sample_file']}")
            entries.append(measure(text, int(row['input_tokens'])))
assert len(entries) == 16
print(json.dumps([dialogue, entries]))
