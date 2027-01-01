"""Build a reproducible runtime-only ZIP from the unpacked extension."""
import hashlib
import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
files = ['manifest.json', 'LICENSE']
files.extend(path.relative_to(root).as_posix() for path in (root / 'vendor').glob('*.LICENSE'))
for script in manifest['content_scripts']:
    files.extend(script['js'])

dest = root / 'dist' / f"context-meter_v{manifest['version']}.zip"
dest.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(dest, 'w') as archive:
    for name in sorted(set(files)):
        path = (root / name).resolve()
        if not path.is_relative_to(root) or path.relative_to(root).as_posix() != name:
            raise ValueError(f'Unexpected extension path {name!r}')
        # Use a fixed timestamp and LF so Windows and Linux checkouts agree.
        data = path.read_bytes().replace(b'\r\n', b'\n')
        entry = zipfile.ZipInfo(name)
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

with zipfile.ZipFile(dest) as archive:
    if archive.testzip() is not None or set(archive.namelist()) != set(files):
        raise ValueError('Package verification failed')
print(dest.name, hashlib.sha256(dest.read_bytes()).hexdigest())
