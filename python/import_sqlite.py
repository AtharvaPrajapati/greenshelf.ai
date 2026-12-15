"""Optional local SQLite/PDF bridge. Works with the included fictional fixture only."""
from pathlib import Path
import argparse, json, re, sqlite3
ROOT=Path(__file__).resolve().parents[1]
CATALOGUE=re.compile(r'\bGS-\d+\b',re.I)
def init(db):
    db.executescript("""
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS products (catalogue_id TEXT PRIMARY KEY, name TEXT NOT NULL, company TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS documents (filename TEXT PRIMARY KEY, title TEXT NOT NULL, catalogue_id TEXT REFERENCES products(catalogue_id), status TEXT NOT NULL);
    """)
    fixture=json.loads((ROOT/'src'/'data.json').read_text())
    db.executemany("INSERT OR REPLACE INTO products VALUES (?,?,?)", [(p['id'],p['name'],p['company']) for p in fixture['products']])
def run(args):
    from pypdf import PdfReader
    with sqlite3.connect(args.database) as db:
        init(db)
        for path in sorted(args.pdf_dir.glob("*.pdf")):
            reader=PdfReader(path)
            meta=reader.metadata or {}
            title=str(meta.get('/Title') or path.stem)
            subject=str(meta.get('/Subject') or '')
            ids={m.lower() for m in CATALOGUE.findall(subject)}
            code=next(iter(ids)) if len(ids)==1 else None
            if code and not db.execute('SELECT 1 FROM products WHERE catalogue_id=?',(code,)).fetchone(): code=None
            db.execute('INSERT OR REPLACE INTO documents VALUES (?,?,?,?)',(path.name,title,code,'pending_review' if code else 'unmatched'))
        print(json.dumps([dict(zip(('filename','title','catalogue_id','status'),row)) for row in db.execute('SELECT * FROM documents ORDER BY filename')],indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--pdf-dir',type=Path,default=ROOT/'fixtures'/'pdf')
    p.add_argument('--database',type=Path,default=ROOT/'greenshelf-fixture.sqlite')
    run(p.parse_args())
