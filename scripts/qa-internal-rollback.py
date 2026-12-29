"""Offline rehearsal for Pages only. No database, Auth or Storage restoration."""
import hashlib
import re
import subprocess
import tarfile
import tempfile
from pathlib import Path


def manifest(root):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file()}


def restore(archive, destination):
    with tarfile.open(archive) as source:
        source.extractall(destination, filter='data')


def rehearse(root):
    revision = subprocess.check_output(['git', 'rev-parse', 'origin/gh-pages^{commit}'], text=True).strip()
    snapshot = root / 'pages.tar'
    subprocess.run(['git', 'archive', '-o', str(snapshot), revision], check=True)
    site = root / 'candidate'
    restore(snapshot, site)
    original = manifest(site)
    assert 'empreendimentos/index.html' in original and 'CNAME' in original
    entries = {k for k in original if k.startswith('interno/') and k.endswith('/index.html')}
    entries.update(['sistema/index.html', 'interno/publicos/index.html'])
    html = Path('dist/index.html').read_text()
    assets = set(re.findall(r'"/(assets/index-[\w-]+\.(?:css|js))"', html))
    assert len(assets) == 2
    for key in assets:
        payload = (Path('dist') / key).read_bytes()
        if key in original:
            assert (site / key).read_bytes() == payload
        else:
            (site / key).write_bytes(payload)
    for key in entries:
        path = site / key
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(html)
    candidate = manifest(site)
    unchanged = set(original) - entries
    assert all(candidate[k] == original[k] for k in unchanged)
    assert set(candidate) == set(original) | entries | assets
    assert all((site / key).read_text() == html for key in entries)
    # A clean replacement removes new bundles and routes as well.
    restored = root / 'restored'
    restore(snapshot, restored)
    assert manifest(restored) == original
    print(revision, len(entries), 'internal entries,', len(unchanged), 'unchanged,',
          len(original), 'restored (SHA-256)')


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run without -O')
    with tempfile.TemporaryDirectory() as folder:
        rehearse(Path(folder))
