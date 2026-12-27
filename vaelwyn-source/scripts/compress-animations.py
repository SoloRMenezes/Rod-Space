"""Create deterministic gzip copies of the self-contained animation GLBs."""
import gzip
import json
from pathlib import Path
import struct
import sys

source, output = map(Path, sys.argv[1:3])
files = sorted((source / 'assets/animations/kaykit').glob('Rig_*.glb'))
files += sorted((source / 'packs/kaykit-adventurers/Animations/gltf/Rig_Medium').glob('Rig_Medium_*.glb'))
if len(files) != 14:
    raise SystemExit('Expected 14 animation files')
output.mkdir(parents=True, exist_ok=True)
for path in files:
    data = path.read_bytes()
    if data[:4] != b'glTF' or struct.unpack_from('<I', data, 4)[0] != 2:
        raise SystemExit(f'Invalid GLB: {path}')
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+length])
    if doc.get('images') or any('uri' in b for b in doc.get('buffers', [])):
        raise SystemExit(f'Animation must be self-contained: {path}')
    (output / (path.name + '.gz')).write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
