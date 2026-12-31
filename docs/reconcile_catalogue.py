"""Offline reconciliation of the two reviewed Word editions. Requires Pillow.
No credentials, hosted connections, order updates or stock writes. See docs/catalogue-import.md.
"""
import argparse
import csv
import hashlib
import io
import json
import re
import sqlite3
import uuid
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / 'interactive-demo'
WORK = DEMO / 'publish' / 'catalogue-review'
DOCS = {
    'MRCAS BAZAR PD (1).docx': 'cb2c14146f20020d72edc009ed38bf3b64800ef1cfc50426b6f0f15aae489500',
    'MRCAS BAZAR PD 2.docx': '7b29eb9699bd03ef1c254a659aa73906cdf1f39641c5a4aeca28ff699765bdc6',
}
# Source entry order verified against docs/catalogue-approval.csv and the original JPEGs.
SUBS = ['Bracelets', 'Jewellery sets', 'Rings', 'Jewellery sets', 'Home textiles',
        'Jewellery sets', 'Home textiles', 'Waist chains', 'Jewellery sets']
TYPES = {
    'Scrunchie': ('Accessories', 'Scrunchies'),
    'Mobile Charm': ('Accessories', 'Mobile charms'),
    'Bangles': ('Accessories', 'Bangles'),
    'Glass Painting': ('Home Decor', 'Glass paintings'),
    'Hair Clip': ('Accessories', 'Hair clips'),
    'Canvas Painting': ('Home Decor', 'Paintings'),
    'Wall Art': ('Home Decor', 'Wall art'),
    'Artificial Flowers': ('Others', 'Handmade flowers'),
    'Keychain': ('Accessories', 'Keychains'),
}
HEADINGS = {
    'Article Type (AT)': 'articleType', 'PDN (Display Name)': 'name',
    'LVN (List View Name)': 'listName', 'Product Details (PD)': 'details',
    'Product Description': 'description', 'Product Details': 'details',
    'Features': 'features', 'Style Note (SN)': 'styleNote', 'Material & Care (M&C)': 'care',
    'Size & Fit (SNF)': 'sizeFit', 'Care Instructions': 'care',
    'Product Name': 'name', 'Product Title': 'name',
}


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def write_json(path, value):
    data = json.dumps(value, ensure_ascii=False, indent=2).encode('utf8')
    tmp = path.with_suffix('.tmp')
    tmp.write_bytes(data)
    tmp.replace(path)


def read_document(source, edition):
    name = list(DOCS)[edition-1]
    path = source / name
    if sha(path.read_bytes()) != DOCS[name]:
        raise ValueError(f'{name} changed. Review image boundaries and price conflicts before importing.')
    with ZipFile(path) as doc:
        refs = {r.get('Id'): r.get('Target') for r in ET.fromstring(doc.read('word/_rels/document.xml.rels'))}
        xml = ET.fromstring(doc.read('word/document.xml'))
        paragraphs = []
        media = {k: doc.read(k) for k in doc.namelist() if k.startswith('word/media/')}
        for p in xml.iterfind('.//{*}p'):
            text = ''.join(t.text or '' for t in p.findall('.//{*}t')).strip()
            photos = []
            for b in p.findall('.//{*}blip'):
                target = 'word/' + refs[b.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')]
                rect = p.find('.//{*}srcRect')
                photos.append(dict(file=target, sha256=sha(media[target]), crop=rect.attrib if rect is not None else {}))
            paragraphs.append((re.sub(r'\[Brand Name\]', 'MRCAS Bazaar', text, flags=re.I), photos))
        if set(media) != {img['file'] for _, photos in paragraphs for img in photos}:
            raise ValueError('Unmapped embedded image')
        if edition == 1:
            with ZipFile(ROOT / 'docs/reference-assets/MRCAS_Bazaar_Product_Description.docx') as original:
                if not all(original.read(k) == v for k, v in media.items()):
                    raise ValueError('Existing product image mapping changed')
        return paragraphs, media


def split_entries(lines, edition):
    if edition == 1:
        starts = [0] + [idx for idx, (s, _) in enumerate(lines) if re.match(r'^1[.,;][2-9]\b', s)]
        for a, b in zip(starts, starts[1:] + [len(lines)]):
            yield [s for s, _ in lines[a:b] if s], [p for _, photos in lines[a:b] for p in photos]
    else:
        end = next(i for i, (s, _) in enumerate(lines) if s == 'Services')
        # Photos 2 and 3 are anchored to the previous size paragraph. Pair in drawing
        # order, independently of text. Each size field closes a physical entry.
        photos = [p for _, images in lines[:end] for p in images]
        ends = [i+1 for i, (s, _) in enumerate(lines[:end]) if s.startswith('Size & Fit')]
        ends[7] += 1  # Bangle Size follows an otherwise empty heading.
        if len(ends) != 44 or len(photos) != 44 or ends[-1] != end:
            raise ValueError('Source entry boundaries changed')
        for a, b, photo in zip([0] + ends[:-1], ends, photos):
            yield [s for s, _ in lines[a:b] if s], [photo]


def fields(lines, edition, entry):
    current = None
    result = {}
    for s in lines:
        if s.startswith('Rs'):
            continue
        s = re.sub(r'^1[.,;]\d\s*|^8\. (?=Article Type)', '', s)
        if not s or s == 'MRCAS BAZAR PRODUCT DESCRIPTION':
            continue
        label, _, value = s.partition(':')
        if label in HEADINGS:
            current = HEADINGS[label]
            s = value.strip()
        elif edition == 1 and entry == 4 and not current:
            result['name'] = s
            current = 'description'
            continue
        if current:
            result[current] = (result.get(current, '') + '\n' + s).strip()
    text = '\n'.join(lines)
    labels = r'Colour|Design|Pattern|Closure|Set Content|Set Includes|Package Includes|Material|Base Material|Dimensions|Frame|Quantity|Type'
    for m in re.finditer(r'(?:^|\s)(' + labels + r'):\s*(.+?)(?=\s(?:' + labels + r'):|\n|$)', text):
        result.setdefault(m[1], m[2].strip())
    if edition == 1 and entry == 7:
        result['name'] = result['Package Includes']
    if edition == 2:
        care = result['care'].removeprefix('Material: ')
        material, instructions = re.split(
            r'\s+(?=(?:Hand wash|Clean|Dust|Handle|Avoid|Keep|Store|Wipe|Stone/Bead Type)\b)', care, maxsplit=1)
        result.update(Material=material, care=instructions)
    return result


def classify(article):
    for key, value in TYPES.items():
        if key in article:
            return value
    raise ValueError(article)


def price_for(lines):
    prices = [s for s in lines if s.startswith('Rs')]
    if len(prices) != 1:
        return None, 'conflicting prices' if prices else 'missing price'
    price = re.fullmatch(r'Rs\.?\s+([1-9]\d*)', prices[0])
    return (int(price[1]), '') if price else (None, 'malformed price')


def photos_for(entry, photo, raw, folder, alt):
    # OOXML source rectangles are in thousandths of a percent. Clamp negative margins.
    with Image.open(io.BytesIO(raw)) as source:
        src = ImageOps.exif_transpose(source).convert('RGB')
    left, top, right, bottom = [max(0, int(photo['crop'].get(k, 0)))/100000 for k in 'ltrb']
    frame = src.crop((left*src.width, top*src.height, (1-right)*src.width, (1-bottom)*src.height))
    # The document embeds three multi-view strips with blank separators.
    count = {29: 3, 37: 2, 40: 2}.get(entry, 1)
    images = []
    for i in range(count):
        view = frame.crop((i*frame.width/count, 0, (i+1)*frame.width/count, frame.height))
        filename = f'pd2-{entry:02}-{i+1:02}'
        image = dict(width=view.width, height=view.height, alt=alt if count == 1 else f'{alt}, view {i+1}')
        for key, suffix, bound, quality in [('url', '', None, 93), ('thumbnail', '-small', 640, 85), ('thumb', '-thumb', 160, 82)]:
            scaled = view.copy()
            if bound:
                scaled.thumbnail((bound, bound), Image.Resampling.LANCZOS)
            name = filename + suffix + '.webp'
            scaled.save(folder / name, 'WEBP', quality=quality, exif=b'')
            image[key] = '/photos/' + name
        images.append(image)
    return images


def reconcile(source, work):
    base = json.loads((DEMO / 'catalogue.json').read_text(encoding='utf8'))
    categories = {c['name']: c for c in base['categories']}
    existing = {p['name']: p for p in base['products']}
    with (ROOT / 'docs/catalogue-approval.csv').open(encoding='utf-8-sig') as f:
        approvals = list(csv.DictReader(f))
    if len(approvals) != 9 or len(existing) != 9:
        raise ValueError('Reconcile the new baseline before continuing')
    rows, additions, subs = [], [], {}
    seen = set()
    folder = work / 'webp'
    folder.mkdir(exist_ok=True, parents=True)
    for edition, source_name in enumerate(DOCS, 1):
        paragraphs, media = read_document(source, edition)
        for key, raw in media.items():
            target = work / f'originals-{edition}' / Path(key).name
            target.parent.mkdir(exist_ok=True)
            if target.exists() and target.read_bytes() != raw:
                raise ValueError('Original backup mismatch')
            target.write_bytes(raw)
        if edition == 2:
            write_json(work / 'services.json', paragraphs[723:])
        for num, (lines, photos) in enumerate(split_entries(paragraphs, edition), 1):
            attrs = fields(lines, edition, num)
            price, issue = price_for(lines)
            reasons = [issue] if issue else []
            if edition == 1:
                approval = approvals[num-1]
                p = existing[approval['Product']]
                if (p['price'] != int(approval['Price INR']) or p['stockQty'] != int(approval['Ready stock'])
                        or p['category'] != approval['Existing category'] or len(p['images']) != len(photos)):
                    raise ValueError('Prior approval changed')
                if [photo['file'] for photo in photos] != [
                        'word/media/image'+i.strip()+'.jpeg' for i in approval['Original JPEGs'].split('/')]:
                    raise ValueError('Source photo mismatch')
                product_id, slug, category, previous = p['id'], p['slug'], p['category'], p['price']
                sub = subs[product_id] = SUBS[num-1]
                action = 'retain existing' if price is None or num == 3 else 'propose price change'
                if num == 3:
                    reasons.append('rings photo, text duplicates pearl set 1.2')
                if num == 4:
                    reasons.append('confirm structured colour')
                name = p['name']
                images = p['images']
                stock = p['stockQty']
            else:
                if len(photos) != 1 or not all(attrs.get(k) for k in ('articleType','name','listName','details','care','sizeFit')):
                    raise ValueError(f'Missing source fields for PD2 {num}')
                category, sub = classify(attrs['articleType'])
                cat = categories[category]
                name = attrs['name']
                if num in [31, 32, 33]:
                    name += ' – ' + attrs['Colour']
                slug = re.sub('[^a-z0-9]+', '-', name.lower()).strip('-') + f'-pd2-{num:02}'
                product_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f'mrcas-bazaar/pd2/{num}'))
                previous = stock = None
                if num == 43:
                    reasons.append('check provenance, source drawing labelled Generated image 1')
                if 11 <= num <= 16:
                    reasons.append('confirm variant identity and price')
                images = photos_for(num, photos[0], media[photos[0]['file']], folder, name)
                for image in images:
                    digest = sha((folder / Path(image['url']).name).read_bytes())
                    if digest in seen:
                        reasons.append('duplicate photograph')
                    seen.add(digest)
                action = 'hold' if reasons else 'preview only'
                if not reasons:
                    description = '\n\n'.join(filter(None, [attrs['details'], attrs.get('features'), attrs.get('styleNote')]))
                    additions.append(dict(
                        id=product_id, name=name, slug=slug, price=price, type='ready',
                        category=category, categoryId=cat['id'], categorySlug=cat['slug'], subcategory=sub,
                        shortDescription=attrs['listName'], longDescription=description,
                        dimensions=attrs.get('sizeFit'), careInstructions=attrs['care'], material=attrs.get('Material'),
                        stockQty=None, readOnly=True, colours=[], sizes=[], status='active', featured=False,
                        images=images, image=images[0]['url']))
            rows.append(dict(
                document=source_name, entry=f'{edition}.{num}', id=product_id, slug=slug, product=name,
                category=category, subcategory=sub, oldPrice=previous, documentPrice=price,
                priceText=' / '.join(s for s in lines if s.startswith('Rs')), stock=stock,
                action=action, review='; '.join(reasons + (['confirm inventory'] if edition == 2 else ['approval required'])),
                fields=attrs, sourceImages=photos, images=images, lines=lines))
    if len(rows) != 53 or len(additions) != 34:
        raise ValueError(f'Unexpected counts {len(rows)}, {len(additions)}')
    for key in ('id', 'slug', 'entry'):
        if len({r[key] for r in rows}) != len(rows):
            raise ValueError(f'Duplicate {key}')
    return rows, dict(products=additions, subcategories=subs)


def stage(work, rows, commit=False):
    """Only stage candidates locally, preserving authenticated commerce and hosted data."""
    db_path = work / 'candidates.sqlite'
    existed = db_path.exists()
    db = sqlite3.connect(db_path)
    try:
        if existed and commit:
            digest = sha(db_path.read_bytes())
            backup = work / ('before-' + digest + '.sqlite')
            if not backup.exists():
                copy = sqlite3.connect(backup)
                try:
                    db.backup(copy)
                    if copy.execute('pragma integrity_check').fetchone() != ('ok',):
                        raise ValueError('Backup validation failed')
                finally:
                    copy.close()
        db.execute('BEGIN IMMEDIATE')
        db.execute('''CREATE TABLE IF NOT EXISTS candidates(
            entry TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, slug TEXT NOT NULL UNIQUE,
            proposed_price INTEGER CHECK(proposed_price > 0),
            stock INTEGER CHECK(stock IS NULL OR (stock >= 0 AND entry LIKE '1.%')), payload TEXT NOT NULL)''')
        for row in rows:
            db.execute('''INSERT INTO candidates VALUES(?,?,?,?,?,?)
                ON CONFLICT(entry) DO UPDATE SET proposed_price=excluded.proposed_price,
                stock=excluded.stock, payload=excluded.payload
                WHERE candidates.id=excluded.id AND candidates.slug=excluded.slug AND candidates.payload<>excluded.payload''',
                (row['entry'], row['id'], row['slug'], row['documentPrice'], row['stock'], json.dumps(row, sort_keys=True)))
        if dict(db.execute('select entry,payload from candidates')) != {r['entry']: json.dumps(r, sort_keys=True) for r in rows}:
            raise ValueError('Stale or conflicting candidate records')
        changed = db.total_changes
        if commit:
            db.commit()
        else:
            db.rollback()
        return changed
    finally:
        db.close()


def preview(work, overlay):
    # Existing products and their approved prices remain in catalogue.json, untouched.
    path = DEMO / 'catalogue.expanded.json'
    if path.exists():
        old = path.read_bytes()
        (work / ('previous-' + sha(old) + '.json')).write_bytes(old)
    for product in overlay['products']:
        for image in product['images']:
            for field in ('url', 'thumbnail', 'thumb'):
                name = Path(image[field]).name
                data = (work / 'webp' / name).read_bytes()
                destination = DEMO / 'public/photos' / name
                if destination.exists() and destination.read_bytes() != data:
                    raise ValueError(f'Unexpected existing asset {name}')
                destination.write_bytes(data)
    write_json(path, overlay)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--stage-demo', action='store_true', help='Commit local SQLite candidates and build preview overlay')
    options = parser.parse_args()
    candidates, overlay = reconcile(options.source, WORK)
    write_json(WORK / 'entries.json', candidates)
    with (WORK / 'reconciliation.csv').open('w', encoding='utf-8-sig', newline='') as report:
        writer = csv.DictWriter(report, fieldnames=list(candidates[0])[:-4], extrasaction='ignore')
        writer.writeheader()
        writer.writerows(candidates)
    changes = stage(WORK, candidates, options.stage_demo)
    if options.stage_demo:
        preview(WORK, overlay)
    print('53 entries, 9 matches, 34 new previews, 10 held,', changes,
          'local SQLite changes' if options.stage_demo else 'changes rolled back')
    print(WORK)
