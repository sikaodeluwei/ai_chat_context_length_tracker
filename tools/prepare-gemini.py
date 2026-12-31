"""Build the local Gemma 4 reference vocabulary from Google's tokenizer.json."""
import hashlib
import json
import sys
from pathlib import Path

raw = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(raw).hexdigest() != '91d9cf86906f78e197021fda88214d448e5c120665d0243a8e776e046986c6bc':
    raise ValueError('Expected google/gemma-4-E4B-it tokenizer.json at 4ecc2ba63bcac23ba4a767fc87025b1450f84c9c')
model = json.loads(raw)['model']
pieces = list(dict.fromkeys(a + b for a, b in model['merges']))
alphabet = ''.join(s for s in model['vocab'] if len(s) == 1)
out = Path(__file__).resolve().parents[1] / 'vendor' / 'gemma4.js'
out.write_text(
    '// Google Gemma 4, Apache-2.0. Modified to retain only the alphabet and ordered merge outputs.\n'
    + 'const gemmaAlphabet = new Set(' + json.dumps(alphabet) + ');\n'
    + 'const gemmaPieces = ' + json.dumps(pieces, ensure_ascii=False, separators=(',', ':')) + ';\n',
    encoding='utf-8', newline='\n',
)
