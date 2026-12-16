"""Validate the staged, publicly served tree without network or dependencies."""
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist').resolve()
errors = []
external = set()
documents = {}
css_refs = re.compile(r"""url\(\s*(["']?)([^)"']+)\1\s*\)""", re.I)
js_import = re.compile(r"""\b(?:from\s+|import\s+)["'](\.[^"']+)["']""")
secrets = re.compile(
    r'-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|'
    r'\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b|'
    r'\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{15,}\b|'
    r'\bsk-(?:proj-|live_)?[A-Za-z0-9_-]{30,}\b'
)


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids = set()
        self.refs = []
        self.has_title = False
        self.has_lang = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'title':
            self.has_title = True
        if tag == 'html':
            self.has_lang = bool(attrs.get('lang'))
        if 'id' in attrs:
            if attrs['id'] in self.ids:
                errors.append(f'{self.path}:{self.getpos()[0]}: duplicate ID')
            self.ids.add(attrs['id'])
        for key in ('href', 'src', 'poster'):
            if attrs.get(key):
                self.refs.append((attrs[key], self.getpos()[0]))
        srcset = attrs.get('srcset') or ''
        if srcset and not srcset.startswith('data:'):
            self.refs.extend((option.strip().split()[0], self.getpos()[0])
                             for option in srcset.split(',') if option.strip())


def destination(ref, source, line=0):
    if ref.startswith('data:'):
        return None
    try:
        target = urlsplit(ref)
    except ValueError:
        errors.append(f'{source}:{line}: invalid URL')
        return None
    if target.scheme in ('mailto', 'tel'):
        return None
    if target.scheme == 'javascript':
        errors.append(f'{source}:{line}: javascript URL is not allowed')
        return None
    if target.scheme or target.netloc:
        if target.scheme != 'https':
            errors.append(f'{source}:{line}: external URL is not HTTPS')
        external.add((target.netloc, target.path))
        return None
    path = unquote(target.path)
    file = root / source if not path else (root / path.lstrip('/') if path.startswith('/') else root / source.parent / path)
    file = file.resolve()
    if not file.is_relative_to(root):
        errors.append(f'{source}:{line}: link outside staged tree')
        return None
    if file.is_dir():
        file = file / 'index.html'
    elif not file.is_file() and not file.suffix and file.with_suffix('.html').is_file():
        file = file.with_suffix('.html')
    if not file.is_file():
        errors.append(f'{source}:{line}: missing local target {path}')
        return None
    if target.fragment and file.suffix == '.html':
        key = file.relative_to(root)
        if key in documents and unquote(target.fragment) not in documents[key].ids:
            errors.append(f'{source}:{line}: missing fragment {target.fragment} in {key}')
    return file


for required in ('index.html', '404.html', 'robots.txt', 'sitemap.xml', '_headers', 'deployment.json'):
    if not (root / required).is_file():
        errors.append(f'missing staged file {required}')
for forbidden in ('.git', '.github', 'tests', 'scripts', 'node_modules', 'DEPLOYMENT.md'):
    if (root / forbidden).exists():
        errors.append(f'private/build-only content staged: {forbidden}')

for p in sorted(root.rglob('*')):
    if not p.is_file():
        continue
    rel = p.relative_to(root)
    if p.name.startswith('.env') or p.suffix.lower() in {'.pem', '.key', '.p12', '.pfx'}:
        errors.append(f'{rel}: unexpected credential-like filename')
    if p.stat().st_size > 25*1024*1024:
        errors.append(f'{rel}: exceeds Cloudflare Pages individual asset limit')
    if p.suffix not in {'.html', '.js', '.mjs', '.css', '.json', '.txt', '.xml', '.svg'} and p.name!='_headers':
        continue
    data = p.read_text(encoding='utf-8')
    if secrets.search(data):
        errors.append(f'{rel}: possible secret signature (value not logged)')
    if p.suffix == '.html':
        page=Page(rel)
        page.feed(data)
        documents[rel]=page
        if not page.has_title or not page.has_lang:
            errors.append(f'{rel}: missing page title or document language')
    elif p.suffix == '.css':
        for _, ref in css_refs.findall(data):
            destination(ref.strip(), rel)
    elif p.suffix in {'.js', '.mjs'}:
        for ref in js_import.findall(data):
            destination(ref, rel)
        with p.open('rb') as source:
            checked = subprocess.run(['node', '--input-type=module', '--check'], stdin=source, capture_output=True)
        if checked.returncode:
            errors.append(f'{rel}: JavaScript parse error')
    elif p.suffix == '.json':
        try:
            json.loads(data)
        except ValueError:
            errors.append(f'{rel}: invalid JSON')

for path, page in documents.items():
    for ref, line in page.refs:
        destination(ref, path, line)

for error in errors:
    print('FAIL:', error)
print(f'Checked {len(documents)} staged HTML documents and {len(external)} distinct HTTPS external targets (syntax only).')
sys.exit(bool(errors))
